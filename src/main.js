/* ============================================================
   AquaWatch — Main Application Bootstrap
   Orchestrates: Header, Views, Sensors, WebSocket, State
   ============================================================ */

import './style.css';
import { VILLAGES, getStatusColor, getStatusLabel } from './config.js';
import { api } from './api.js';
import { wsClient } from './websocket.js';
import { sensorSimulator } from './sensors/sensorSimulator.js';
import { MapView } from './views/mapView.js';
import { TankDetailView } from './views/tankDetailView.js';
import { showToast } from './components/notifications.js';

class AquaWatchApp {
  constructor() {
    this._currentView = 'map';   // 'map' | 'detail'
    this._activeTankId = null;
    this._mapView = null;
    this._detailView = null;
    this._tankStates = new Map();
    this._clock = null;
  }

  async init() {
    this._renderHeader();
    this._startClock();
    await this._connectToCloud();
    this._startSensors();
    this._showMapView();
    this._hideLoadingScreen();
  }

  // ============================================================
  // Header
  // ============================================================

  _renderHeader() {
    const header = document.getElementById('main-header');
    header.innerHTML = `
      <!-- Brand -->
      <div class="header-brand">
        <div class="header-logo">
          <svg viewBox="0 0 32 32" fill="none">
            <defs>
              <linearGradient id="logoGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#38bdf8"/>
                <stop offset="100%" stop-color="#0284c7"/>
              </linearGradient>
            </defs>
            <path d="M16 3C16 3 6 14 6 20a10 10 0 0020 0C26 14 16 3 16 3z" fill="url(#logoGrad)" opacity="0.9"/>
            <path d="M16 10C16 10 10 18 10 22a6 6 0 0012 0C22 18 16 10 16 10z" fill="white" opacity="0.2"/>
          </svg>
          <h1>AquaWatch</h1>
        </div>
        <span class="header-subtitle">Smart Water Grid Monitor</span>
      </div>

      <!-- Tank Navigation Buttons -->
      <nav id="tank-nav" role="navigation" aria-label="Tank navigation">
        ${VILLAGES.map(v => `
          <button
            class="tank-nav-btn"
            id="nav-btn-${v.id}"
            data-tank-id="${v.id}"
            title="${v.name}"
            aria-label="Navigate to ${v.name}"
          >
            <span class="tank-nav-dot" id="nav-dot-${v.id}"></span>
            ${v.shortName}
            <div class="tank-nav-level" title="Water level">
              <div class="tank-nav-level-fill" id="nav-level-${v.id}" style="width:0%;background:${v.themeColor}"></div>
            </div>
          </button>
        `).join('')}
      </nav>

      <!-- System Status -->
      <div class="header-status">
        <div class="system-status">
          <div class="status-indicator" id="cloud-indicator"></div>
          <span id="cloud-status-text">Connecting...</span>
        </div>
        <span class="header-clock" id="header-clock">--:--:--</span>
      </div>
    `;

    // Wire up nav buttons
    document.querySelectorAll('.tank-nav-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const tankId = btn.dataset.tankId;
        this._navigateTo(tankId);
      });
    });
  }

  _startClock() {
    const update = () => {
      const el = document.getElementById('header-clock');
      if (el) el.textContent = new Date().toLocaleTimeString('en-US', { hour12: false });
    };
    update();
    this._clock = setInterval(update, 1000);
  }

  // ============================================================
  // Cloud Connection (WebSocket + REST)
  // ============================================================

  async _connectToCloud() {
    // Try initial REST health check
    try {
      await api.healthCheck();
      this._setCloudStatus(true, 'Cloud Connected');
    } catch (e) {
      this._setCloudStatus(false, 'Backend Starting...');
    }

    // Connect WebSocket for real-time updates
    wsClient.connect();

    wsClient.on('connected', () => {
      this._setCloudStatus(true, 'Live — AWS Backend');
    });

    wsClient.on('disconnected', () => {
      this._setCloudStatus(false, 'Reconnecting...');
    });

    wsClient.on('INIT', (data) => {
      if (data?.tanks) {
        data.tanks.forEach(t => this._onTankUpdate(t));
      }
      if (data?.analytics) {
        this._updateDashboard(data.analytics);
      }
    });

    wsClient.on('TANK_UPDATE', (tank) => {
      this._onTankUpdate(tank);
    });

    wsClient.on('CONTROL_ACTION', (action) => {
      this._onControlAction(action);
    });
  }

  _setCloudStatus(connected, text) {
    const indicator = document.getElementById('cloud-indicator');
    const statusText = document.getElementById('cloud-status-text');
    if (indicator) {
      indicator.style.background = connected ? 'var(--color-success)' : '#ef4444';
      indicator.style.boxShadow = connected
        ? '0 0 8px var(--color-success-glow)'
        : '0 0 8px rgba(239,68,68,0.4)';
    }
    if (statusText) statusText.textContent = text;
  }

  // ============================================================
  // Sensor Simulation
  // ============================================================

  _startSensors() {
    // Listen for valve state changes from cloud control
    wsClient.on('CONTROL_ACTION', (action) => {
      if (action?.tankId) {
        const open = action.type === 'VALVE_OPEN';
        sensorSimulator.setValveState(action.tankId, open);
      }
    });

    // On sensor update, update nav bar immediately
    sensorSimulator.onUpdate((tankId, reading) => {
      const tank = {
        id: tankId,
        currentLevel: reading.waterLevel,
        valveOpen: reading.valveOpen,
        flowRate: reading.flowRate,
        temperature: reading.temperature,
        timestamp: reading.timestamp,
      };
    
      this._tankStates.set(tankId, tank);
    
      this._updateNavBar(
        tankId,
        reading.waterLevel,
        reading.valveOpen
      );
    
      if (this._mapView && this._currentView === 'map') {
        this._mapView.updateTank(tankId, tank);
      }
    
      if (
        this._detailView &&
        this._currentView === 'detail' &&
        this._activeTankId === tankId
      ) {
        this._detailView.updateData(tank);
      }
    });

    sensorSimulator.start();
  }

  // ============================================================
  // State Management
  // ============================================================

  _onTankUpdate(tank) {
    this._tankStates.set(tank.id, tank);

    // Update map view if visible
    if (this._mapView && this._currentView === 'map') {
      this._mapView.updateTank(tank.id, tank);
    }

    // Update detail view if this is the active tank
    if (this._detailView && this._currentView === 'detail' && this._activeTankId === tank.id) {
      this._detailView.updateData(tank);
    }

    // Update nav bar
    this._updateNavBar(tank.id, tank.currentLevel, tank.valveOpen);

    // Update dashboard periodically
    this._fetchAndUpdateDashboard();
  }

  _onControlAction(action) {
    if (!action?.tankId) return;

    const village = VILLAGES.find(v => v.id === action.tankId);
    const name = village?.name || action.tankId;

    if (action.type === 'VALVE_CLOSE' && action.reason === 'auto_shutoff') {
      showToast(
        `🔴 Auto-Shutoff: ${name}`,
        `Water level reached ${action.level}%. Valve automatically closed.`,
        'critical',
        8000
      );
      // Update detail view alerts
      if (this._detailView && this._activeTankId === action.tankId) {
        this._detailView.addAlert({
          type: 'critical',
          message: `⚠️ Auto-shutoff! Level at ${action.level}%`,
          timestamp: Date.now(),
        });
      }
    } else if (action.type === 'VALVE_OPEN' && action.reason === 'auto_resume') {
      showToast(
        `🟢 Valve Resumed: ${name}`,
        `Water level dropped to ${action.level}%. Filling resumed.`,
        'success',
        5000
      );
    }
  }

  async _fetchAndUpdateDashboard() {
    // Throttle — only fetch analytics every 5 seconds
    const now = Date.now();
    if (this._lastAnalyticsFetch && now - this._lastAnalyticsFetch < 5000) return;
    this._lastAnalyticsFetch = now;

    try {
      const analytics = await api.getAnalytics();
      this._updateDashboard(analytics);
    } catch (e) {
      // Silently fail — dashboard uses cached data
    }
  }

  _updateDashboard(analytics) {
    if (this._mapView && this._currentView === 'map') {
      this._mapView.updateDashboard(analytics);
    }
  }

  _updateNavBar(tankId, level, valveOpen) {
    const dot = document.getElementById(`nav-dot-${tankId}`);
    const levelFill = document.getElementById(`nav-level-${tankId}`);

    if (dot) {
      const status = getStatusLabel(level ?? 0);
      dot.className = `tank-nav-dot ${status === 'normal' || status === 'low' ? '' : status}`;
    }
    if (levelFill) {
      levelFill.style.width = `${level ?? 0}%`;
      levelFill.style.background = getStatusColor(level ?? 0);
    }
  }

  // ============================================================
  // Navigation
  // ============================================================

  _navigateTo(tankId) {
    this._activeTankId = tankId;

    if (tankId === 'map') {
      this._showMapView();
      return;
    }

    // If map is visible, fly to tank first then open detail
    if (this._currentView === 'map' && this._mapView) {
      // Update active state
      document.querySelectorAll('.tank-nav-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tankId === tankId);
      });
      this._mapView.flyToTank(tankId);
      // Navigate to detail after fly animation
      setTimeout(() => this._showDetailView(tankId), 1400);
      return;
    }

    this._showDetailView(tankId);

    // Update active state of nav buttons
    document.querySelectorAll('.tank-nav-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tankId === tankId);
    });
  }

  _showMapView() {
    this._currentView = 'map';
    this._activeTankId = null;

    // Clear active nav button states
    document.querySelectorAll('.tank-nav-btn').forEach(btn => btn.classList.remove('active'));

    const content = document.getElementById('main-content');

    // Destroy old views
    if (this._detailView) { this._detailView.destroy(); this._detailView = null; }
    if (this._mapView) { this._mapView.destroy(); this._mapView = null; }

    const mapContainer = document.createElement('div');
    mapContainer.style.cssText = 'width:100%;height:100%;';
    content.innerHTML = '';
    content.appendChild(mapContainer);

    this._mapView = new MapView(mapContainer, (tankId) => this._navigateTo(tankId));

    // Re-apply known tank states to map
    this._tankStates.forEach((tank, id) => {
      this._mapView.updateTank(id, tank);
    });

    // Global callback for popup 'Inspect' button
    window._aquaNavigate = (tankId) => this._showDetailView(tankId);

    this._fetchAndUpdateDashboard();
  }

  _showDetailView(tankId) {
    this._currentView = 'detail';

    const content = document.getElementById('main-content');

    // Destroy old views
    if (this._detailView) { this._detailView.destroy(); this._detailView = null; }
    if (this._mapView) { this._mapView.destroy(); this._mapView = null; }

    const detailContainer = document.createElement('div');
    detailContainer.style.cssText = 'width:100%;height:100%;overflow:hidden;';
    content.innerHTML = '';
    content.appendChild(detailContainer);

    this._detailView = new TankDetailView(
      detailContainer,
      tankId,
      () => this._showMapView()
    );

    // Apply cached state if available
    const cached = this._tankStates.get(tankId);
    if (cached) this._detailView.updateData(cached);
  }

  // ============================================================
  // Loading Screen
  // ============================================================

  _hideLoadingScreen() {
    setTimeout(() => {
      const loading = document.getElementById('loading-screen');
      if (loading) loading.classList.add('hidden');
    }, 1200);
  }
}

// ============================================================
// Bootstrap
// ============================================================

const app = new AquaWatchApp();

window.addEventListener('DOMContentLoaded', () => {
  app.init().catch(console.error);
});
