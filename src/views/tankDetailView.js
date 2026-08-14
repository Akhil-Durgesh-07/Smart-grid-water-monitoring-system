/* ============================================================
   Tank Detail View — Detailed inspection view for a single tank
   Shows large tank, 3 sensor gauges, history chart, control panel
   ============================================================ */

import { getVillageById, getStatusLabel, getStatusText, getStatusColor, formatTime, formatNumber } from '../config.js';
import { SensorGauge } from '../components/sensorGauge.js';
import { WaterLevelChart } from '../components/chart.js';
import { api } from '../api.js';

export class TankDetailView {
  constructor(container, tankId, onBack) {
    this.container = container;
    this.tankId = tankId;
    this.onBack = onBack;
    this.village = getVillageById(tankId);
    this._gauges = {};
    this._chart = null;
    this._currentLevel = 0;
    this._valveOpen = true;
    this._render();
    this._loadHistory();
  }

  _render() {
    const v = this.village;
    if (!v) return;

    this.container.innerHTML = `
      <div class="detail-view" id="detail-view-${this.tankId}">
        <!-- Header -->
        <div class="detail-header">
          <div class="detail-header-left">
            <button class="back-btn" id="back-btn" title="Back to Map">←</button>
            <div class="detail-title">
              <h2 style="background:${v.themeGradient};-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;">
                ${v.name}
              </h2>
              <p>🌍 ${v.description} · Population: ${v.population.toLocaleString()} · Capacity: ${formatNumber(v.tankCapacity)} L</p>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:16px;">
            <div style="display:flex;align-items:center;gap:8px;font-size:0.75rem;color:var(--text-muted);">
              <span style="width:8px;height:8px;border-radius:50%;background:var(--color-success);box-shadow:0 0 6px var(--color-success-glow);animation:pulseDot 2s ease-in-out infinite;display:inline-block;"></span>
              Live Monitoring
            </div>
            <div class="detail-status-badge normal" id="detail-status-badge">NORMAL</div>
          </div>
        </div>

        <!-- Main detail grid -->
        <div class="detail-grid">

          <!-- LEFT: Large Tank Visualization -->
          <div class="detail-tank-section">
            <div class="tank-large" id="large-tank-${this.tankId}">
              <!-- Cap -->
              <div style="display:flex;align-items:center;gap:4px;">
                <div style="width:8px;height:8px;border-radius:50%;background:var(--color-success);box-shadow:0 0 6px var(--color-success-glow);" id="live-dot-${this.tankId}"></div>
                <span style="font-size:0.65rem;color:var(--text-muted);font-family:var(--font-mono);">LIVE</span>
              </div>
              <div style="width:190px;height:14px;background:linear-gradient(90deg,#374151,#6b7280,#9ca3af,#6b7280,#374151);border-radius:7px 7px 2px 2px;box-shadow:0 -2px 8px rgba(0,0,0,0.3);position:relative;z-index:2;">
                <!-- Inlet pipe -->
                <div style="position:absolute;top:-22px;left:50%;transform:translateX(-50%);width:16px;height:22px;background:linear-gradient(90deg,#4b5563,#6b7280,#4b5563);border-radius:2px 2px 0 0;border:1px solid rgba(255,255,255,0.08);overflow:hidden;">
                  <div class="pipe-flow flowing" id="inlet-flow-${this.tankId}"></div>
                </div>
              </div>

              <!-- Tank body -->
              <div style="width:180px;height:260px;background:linear-gradient(90deg,#374151,#4b5563,#6b7280,#9ca3af,#6b7280,#4b5563,#374151);border-radius:4px;position:relative;overflow:hidden;border:1px solid rgba(255,255,255,0.08);box-shadow:inset -6px 0 20px rgba(0,0,0,0.2),inset 6px 0 20px rgba(0,0,0,0.2),0 8px 32px rgba(0,0,0,0.5),0 0 40px ${v.themeColor}20;">
                <!-- Highlight stripe -->
                <div style="position:absolute;top:0;left:15%;width:8px;bottom:0;background:linear-gradient(180deg,rgba(255,255,255,0.08),rgba(255,255,255,0.03));pointer-events:none;"></div>

                <!-- Water fill -->
                <div id="large-water-container-${this.tankId}" style="position:absolute;bottom:0;left:0;right:0;height:30%;overflow:hidden;transition:height 1.2s ease;">
                  <div style="position:absolute;bottom:0;left:-10%;right:-10%;top:0;background:linear-gradient(180deg,${v.themeColor}dd,${v.themeColor}bb,${v.themeColor}99);">
                    <div style="position:absolute;top:-8px;left:-50%;width:200%;height:16px;border-radius:45%;background:${v.themeColor}55;animation:waveMotion1 3s ease-in-out infinite;"></div>
                    <div style="position:absolute;top:-5px;left:-50%;width:200%;height:14px;border-radius:45%;background:${v.themeColor}33;animation:waveMotion2 4s ease-in-out infinite;"></div>
                  </div>
                </div>

                <!-- Level markers -->
                <div style="position:absolute;top:0;right:0;bottom:0;width:40px;pointer-events:none;z-index:2;">
                  ${[100,75,50,25,0].map(m => `
                    <div style="position:absolute;right:4px;bottom:${m}%;display:flex;align-items:center;gap:2px;transform:translateY(50%);">
                      <div style="width:10px;height:1px;background:rgba(255,255,255,0.2);"></div>
                      <span style="font-family:var(--font-mono);font-size:0.5rem;color:rgba(255,255,255,0.3);">${m}%</span>
                    </div>
                  `).join('')}
                </div>

                <!-- Level percentage label -->
                <div id="large-tank-label-${this.tankId}" style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);font-family:var(--font-mono);font-size:2rem;font-weight:800;color:white;text-shadow:0 2px 8px rgba(0,0,0,0.5);z-index:2;letter-spacing:-0.02em;">--%</div>
              </div>

              <!-- Base -->
              <div style="width:200px;height:16px;background:linear-gradient(90deg,#1f2937,#374151,#4b5563,#374151,#1f2937);border-radius:0 0 6px 6px;box-shadow:0 4px 12px rgba(0,0,0,0.4);position:relative;z-index:2;">
                <!-- Outlet pipe -->
                <div style="position:absolute;bottom:-30px;left:50%;transform:translateX(-50%);width:20px;height:30px;background:linear-gradient(90deg,#4b5563,#6b7280,#4b5563);border-radius:0 0 4px 4px;border:1px solid rgba(255,255,255,0.08);overflow:hidden;">
                  <div class="pipe-flow" id="outlet-flow-${this.tankId}"></div>
                </div>
              </div>
            </div>

            <!-- Village info card -->
            <div class="glass-card" style="width:100%;max-width:280px;margin-top:48px;">
              <div class="glass-card-header">
                <span class="glass-card-title">Tank Info</span>
                <span style="font-size:0.75rem;color:var(--text-muted);font-family:var(--font-mono);">${this.tankId.replace('-', ' ').toUpperCase()}</span>
              </div>
              <div class="tank-info-grid">
                <div class="info-item">
                  <div class="info-item-label">Capacity</div>
                  <div class="info-item-value">${formatNumber(v.tankCapacity)} L</div>
                </div>
                <div class="info-item">
                  <div class="info-item-label">Population</div>
                  <div class="info-item-value">${v.population.toLocaleString()}</div>
                </div>
                <div class="info-item">
                  <div class="info-item-label">Current Vol.</div>
                  <div class="info-item-value" id="current-vol-${this.tankId}">— L</div>
                </div>
                <div class="info-item">
                  <div class="info-item-label">Last Update</div>
                  <div class="info-item-value" id="last-update-${this.tankId}">—</div>
                </div>
              </div>
            </div>
          </div>

          <!-- CENTER TOP: Sensor Gauges -->
          <div class="detail-sensors-section glass-card" style="grid-column:2;grid-row:1;">
            <div class="glass-card-header">
              <span class="glass-card-title">📡 Live Sensor Readings</span>
              <span style="font-size:0.65rem;color:var(--text-muted);font-family:var(--font-mono);animation:textPulse 2s ease-in-out infinite;">● Transmitting to Cloud</span>
            </div>
            <div class="gauge-container" id="gauges-${this.tankId}"></div>

            <!-- Sensor IDs (for realism) -->
            <div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap;">
              <div style="padding:4px 10px;background:rgba(255,255,255,0.03);border-radius:4px;font-size:0.6rem;font-family:var(--font-mono);color:var(--text-dim);border:1px solid rgba(255,255,255,0.04);">
                SNS-WL-${this.tankId.split('-')[1].padStart(3,'0')} · Ultrasonic Level
              </div>
              <div style="padding:4px 10px;background:rgba(255,255,255,0.03);border-radius:4px;font-size:0.6rem;font-family:var(--font-mono);color:var(--text-dim);border:1px solid rgba(255,255,255,0.04);">
                SNS-FR-${this.tankId.split('-')[1].padStart(3,'0')} · Flow Meter
              </div>
              <div style="padding:4px 10px;background:rgba(255,255,255,0.03);border-radius:4px;font-size:0.6rem;font-family:var(--font-mono);color:var(--text-dim);border:1px solid rgba(255,255,255,0.04);">
                SNS-TH-${this.tankId.split('-')[1].padStart(3,'0')} · Thermistor
              </div>
            </div>
          </div>

          <!-- CENTER BOTTOM: Chart -->
          <div class="detail-chart-section glass-card" style="grid-column:2;grid-row:2;">
            <div id="chart-wrapper-${this.tankId}" class="chart-wrapper"></div>
          </div>

          <!-- RIGHT: Controls & Alerts -->
          <div class="detail-controls-section" style="grid-column:3;grid-row:1/3;">

            <!-- Valve Control -->
            <div class="glass-card control-card">
              <div class="glass-card-header">
                <span class="glass-card-title">🎛️ Valve Control</span>
                <div style="width:6px;height:6px;border-radius:50%;background:var(--color-success);box-shadow:0 0 6px var(--color-success-glow);animation:pulseDot 2s ease-in-out infinite;"></div>
              </div>

              <div class="valve-control">
                <!-- Large visual valve -->
                <div style="position:relative;width:100px;height:100px;">
                  <svg viewBox="0 0 100 100" style="width:100%;height:100%;">
                    <circle cx="50" cy="50" r="44" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.06)" stroke-width="2"/>
                    <circle cx="50" cy="50" r="36" fill="rgba(255,255,255,0.02)" stroke="rgba(255,255,255,0.05)" stroke-width="1"/>
                    <circle id="valve-ring-${this.tankId}" cx="50" cy="50" r="44" fill="none" stroke="#10b981" stroke-width="3" stroke-dasharray="276 276" stroke-dashoffset="0" style="transition:all 0.5s ease;filter:drop-shadow(0 0 4px #10b98180);"/>
                    <text id="valve-icon-${this.tankId}" x="50" y="55" text-anchor="middle" font-size="28" fill="white">💧</text>
                  </svg>
                </div>

                <div class="valve-toggle on" id="valve-toggle-${this.tankId}" title="Toggle Valve">
                  <div class="valve-toggle-knob"></div>
                </div>
                <div class="valve-status open" id="valve-status-${this.tankId}">VALVE OPEN</div>
                <div style="font-size:0.65rem;color:var(--text-muted);text-align:center;">Click to manually toggle</div>
              </div>

              <!-- Auto-control indicator -->
              <div style="padding:10px 12px;background:rgba(16,185,129,0.06);border-radius:8px;border:1px solid rgba(16,185,129,0.15);">
                <div style="font-size:0.7rem;font-weight:600;color:var(--color-success);margin-bottom:4px;">☁️ Auto-Control Active</div>
                <div style="font-size:0.65rem;color:var(--text-muted);line-height:1.4;">
                  Cloud system auto-shuts off at <strong>95%</strong> and reopens at <strong>80%</strong>
                </div>
              </div>
            </div>

            <!-- AWS Cloud Info -->
            <div class="glass-card">
              <div class="glass-card-header">
                <span class="glass-card-title">☁️ Cloud Status</span>
              </div>
              <div style="display:flex;flex-direction:column;gap:8px;">
                <div style="display:flex;align-items:center;justify-content:space-between;font-size:0.7rem;">
                  <span style="color:var(--text-muted);">AWS Backend</span>
                  <span style="color:var(--color-success);font-weight:600;">Connected</span>
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;font-size:0.7rem;">
                  <span style="color:var(--text-muted);">WebSocket</span>
                  <span id="ws-status-detail" style="color:var(--color-success);font-weight:600;">Live</span>
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;font-size:0.7rem;">
                  <span style="color:var(--text-muted);">Data Pipeline</span>
                  <span style="color:var(--color-success);font-weight:600;">REST API</span>
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;font-size:0.7rem;">
                  <span style="color:var(--text-muted);">Region</span>
                  <span style="color:var(--text-secondary);font-weight:600;">ap-south-1</span>
                </div>
                <div style="height:1px;background:var(--glass-border);margin:4px 0;"></div>
                <div style="display:flex;align-items:center;justify-content:space-between;font-size:0.7rem;">
                  <span style="color:var(--text-muted);">Sensor Interval</span>
                  <span style="color:var(--text-secondary);font-family:var(--font-mono);">2s</span>
                </div>
              </div>
            </div>

            <!-- Alert Log -->
            <div class="glass-card" style="flex:1;overflow:hidden;display:flex;flex-direction:column;">
              <div class="glass-card-header">
                <span class="glass-card-title">🔔 Alert Log</span>
                <span id="alert-count-${this.tankId}" style="font-size:0.65rem;font-family:var(--font-mono);color:var(--text-muted);">0 alerts</span>
              </div>
              <div class="alert-log" id="alert-log-${this.tankId}">
                <div style="font-size:0.7rem;color:var(--text-dim);text-align:center;padding:16px;">No alerts yet</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    // Initialize gauges
    const gaugesEl = this.container.querySelector(`#gauges-${this.tankId}`);
    if (gaugesEl) {
      this._gauges.level = new SensorGauge(
        this._createGaugeContainer(gaugesEl),
        { label: 'Water Level', icon: '📊', unit: '%', min: 0, max: 100, color: this.village.themeColor, decimals: 1, id: `g-level-${this.tankId}` }
      );
      this._gauges.flow = new SensorGauge(
        this._createGaugeContainer(gaugesEl),
        { label: 'Flow Rate', icon: '🌊', unit: 'L/min', min: 0, max: 50, color: '#38bdf8', decimals: 1, id: `g-flow-${this.tankId}` }
      );
      this._gauges.temp = new SensorGauge(
        this._createGaugeContainer(gaugesEl),
        { label: 'Temperature', icon: '🌡️', unit: '°C', min: 15, max: 45, color: '#f59e0b', decimals: 1, id: `g-temp-${this.tankId}` }
      );
    }

    // Initialize chart
    const chartWrapper = this.container.querySelector(`#chart-wrapper-${this.tankId}`);
    if (chartWrapper) {
      this._chart = new WaterLevelChart(chartWrapper, { color: this.village.themeColor });
    }

    // Back button
    const backBtn = this.container.querySelector('#back-btn');
    if (backBtn) backBtn.addEventListener('click', () => this.onBack());

    // Valve toggle
    const toggle = this.container.querySelector(`#valve-toggle-${this.tankId}`);
    if (toggle) {
      toggle.addEventListener('click', async () => {
        const newState = !this._valveOpen;
        try {
          await api.controlValve(this.tankId, newState);
          this._valveOpen = newState;
          this._updateValveUI(newState);
        } catch (e) {
          console.error('Valve control failed:', e);
        }
      });
    }
  }

  _createGaugeContainer(parent) {
    const el = document.createElement('div');
    parent.appendChild(el);
    return el;
  }

  _updateValveUI(open) {
    const toggle = document.getElementById(`valve-toggle-${this.tankId}`);
    const status = document.getElementById(`valve-status-${this.tankId}`);
    const ring = document.getElementById(`valve-ring-${this.tankId}`);
    const icon = document.getElementById(`valve-icon-${this.tankId}`);
    const inlet = document.getElementById(`inlet-flow-${this.tankId}`);

    if (toggle) { toggle.className = `valve-toggle ${open ? 'on' : ''}`; }
    if (status) {
      status.className = `valve-status ${open ? 'open' : 'closed'}`;
      status.textContent = open ? 'VALVE OPEN' : 'VALVE CLOSED';
    }
    if (ring) {
      ring.style.stroke = open ? '#10b981' : '#ef4444';
      ring.style.filter = `drop-shadow(0 0 4px ${open ? '#10b98180' : '#ef444480'})`;
      ring.style.strokeDashoffset = open ? '0' : '138';
    }
    if (icon) { icon.textContent = open ? '💧' : '🔒'; }
    if (inlet) {
      inlet.className = `pipe-flow ${open ? 'flowing' : ''}`;
    }
  }

  /** Update this view with new sensor data */
  updateData(data) {
    const level = data.waterLevel ?? data.currentLevel ?? 0;
    const flowRate = data.flowRate ?? 0;
    const temperature = data.temperature ?? 25;
    const valveOpen = data.valveOpen !== false;

    this._currentLevel = level;
    this._valveOpen = valveOpen;

    // Large tank water level
    const wc = document.getElementById(`large-water-container-${this.tankId}`);
    if (wc) wc.style.height = `${level}%`;

    const lbl = document.getElementById(`large-tank-label-${this.tankId}`);
    if (lbl) lbl.textContent = `${level.toFixed(1)}%`;

    // Status badge
    const status = getStatusLabel(level);
    const statusText = getStatusText(level);
    const badge = document.getElementById('detail-status-badge');
    if (badge) {
      badge.className = `detail-status-badge ${status}`;
      badge.textContent = statusText;
    }

    // Valve UI
    this._updateValveUI(valveOpen);

    // Outlet pipe flow (consumption)
    const outlet = document.getElementById(`outlet-flow-${this.tankId}`);
    if (outlet) outlet.className = 'pipe-flow flowing';

    // Gauges
    if (this._gauges.level) this._gauges.level.update(level);
    if (this._gauges.flow) this._gauges.flow.update(flowRate);
    if (this._gauges.temp) this._gauges.temp.update(temperature);

    // Chart
    if (this._chart) this._chart.addPoint(level);

    // Volume
    const volEl = document.getElementById(`current-vol-${this.tankId}`);
    if (volEl) volEl.textContent = `${formatNumber(level / 100 * this.village.tankCapacity)} L`;

    const updEl = document.getElementById(`last-update-${this.tankId}`);
    if (updEl) updEl.textContent = new Date().toLocaleTimeString();
  }

  /** Add an alert to the log */
  addAlert(alert) {
    const log = document.getElementById(`alert-log-${this.tankId}`);
    if (!log) return;

    // Remove placeholder
    const placeholder = log.querySelector('[style*="text-align:center"]');
    if (placeholder) placeholder.remove();

    const item = document.createElement('div');
    item.className = `alert-item ${alert.type || 'info'}`;
    item.innerHTML = `
      ${alert.message}
      <span class="alert-time">${formatTime(alert.timestamp || Date.now())}</span>
    `;
    log.prepend(item);

    // Keep max 20 in log
    while (log.children.length > 20) log.lastChild.remove();

    // Update count
    const cnt = document.getElementById(`alert-count-${this.tankId}`);
    if (cnt) cnt.textContent = `${log.children.length} alert${log.children.length !== 1 ? 's' : ''}`;
  }

  /** Load historical data from cloud */
  async _loadHistory() {
    try {
      const result = await api.getTank(this.tankId);
      if (result?.history?.length && this._chart) {
        this._chart.setData(result.history);
      }
      if (result?.alerts?.length) {
        result.alerts.slice(0, 10).reverse().forEach(a => this.addAlert(a));
      }
      if (result?.tank) {
        this.updateData(result.tank);
      }
    } catch (e) {
      console.warn('Could not load history:', e.message);
    }
  }

  destroy() {
    this.container.innerHTML = '';
    this._chart = null;
    this._gauges = {};
  }
}
