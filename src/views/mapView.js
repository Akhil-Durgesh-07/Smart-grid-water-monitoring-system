/* ============================================================
   Map View — Real Leaflet.js Interactive Map
   Shows all 5 Hyderabad villages with tank markers on real map
   ============================================================ */

import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { VILLAGES, MAP_CENTER, MAP_DEFAULT_ZOOM, getStatusColor, getStatusLabel, getStatusText, formatNumber } from '../config.js';
import { DashboardOverlay } from '../components/dashboard.js';

export class MapView {
  constructor(container, onNavigate) {
    this.container = container;
    this.onNavigate = onNavigate;
    this._map = null;
    this._markers = new Map();   // tankId → Leaflet marker
    this._markerEls = new Map(); // tankId → DOM element
    this._dashboard = null;
    this._render();
  }

  _render() {
    this.container.innerHTML = `
      <div class="map-container" id="map-container">
        <!-- Leaflet map fills this element -->
        <div id="leaflet-map"></div>

        <!-- Info badge top-left -->
        <div class="map-info-panel" style="top:20px;left:60px;">
          <div class="map-info-badge">
            <div class="live-dot"></div>
            Distribution Network — Hyderabad Region &nbsp;|&nbsp; 5 Zones Active
          </div>
        </div>

        <!-- Dashboard overlay -->
        <div id="dashboard-wrapper"></div>
      </div>
    `;

    // Init Leaflet after DOM is ready
    requestAnimationFrame(() => {
      this._initLeaflet();
      this._initDashboard();
    });
  }

  _initLeaflet() {
    if (!L) {
      console.error('Leaflet not loaded');
      return;
    }

    // Create map centered on Hyderabad
    this._map = L.map('leaflet-map', {
      center: MAP_CENTER,
      zoom: MAP_DEFAULT_ZOOM,
      zoomControl: true,
      attributionControl: true,
    });

    // Dark map tiles — CartoDB Dark Matter
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 19,
    }).addTo(this._map);

    // Draw service area circles and markers for each village
    VILLAGES.forEach(v => this._addVillageMarker(v));

    // Fit map to show all markers
    const bounds = L.latLngBounds(VILLAGES.map(v => v.latlng));
    this._map.fitBounds(bounds, { padding: [60, 60] });
  }

  _addVillageMarker(village) {

    // --- Service area circle ---
    L.circle(village.latlng, {
      radius: 900,
      color: village.themeColor,
      fillColor: village.themeColor,
      fillOpacity: 0.06,
      weight: 1.5,
      opacity: 0.35,
      dashArray: '6, 6',
    }).addTo(this._map);

    // --- Custom HTML marker ---
    const markerEl = document.createElement('div');
    markerEl.className = 'tank-map-marker';
    markerEl.id = `map-marker-${village.id}`;
    markerEl.innerHTML = this._buildMarkerHTML(village, 0, true);

    const icon = L.divIcon({
      html: markerEl,
      className: '',
      iconSize: [58, 90],
      iconAnchor: [29, 90],
      popupAnchor: [0, -90],
    });

    const marker = L.marker(village.latlng, { icon, zIndexOffset: 100 });

    // --- Popup ---
    const popupEl = document.createElement('div');
    popupEl.className = 'map-popup';
    popupEl.id = `popup-${village.id}`;
    popupEl.innerHTML = this._buildPopupHTML(village, 0);

    marker.bindPopup(L.popup({
      content: popupEl,
      maxWidth: 240,
      className: 'aqua-popup',
      closeButton: true,
    }));

    // Click opens popup AND allows navigation
    marker.on('click', () => {
      marker.openPopup();
    });

    marker.addTo(this._map);
    this._markers.set(village.id, marker);
    this._markerEls.set(village.id, markerEl);
  }

  _buildMarkerHTML(village, level, valveOpen) {
    const color = getStatusColor(level);
    const statusClass = getStatusLabel(level);
    const fillPct = Math.max(8, level);

    return `
      <div class="tank-marker-wrapper">
        <div class="tank-marker-body ${statusClass === 'critical' ? 'critical' : ''}"
          style="
            --marker-color: ${color};
            --marker-glow: ${color}44;
            --fill-height: ${fillPct}%;
            --fill-color: ${color}22;
          ">
          <div class="tank-marker-id">${village.id.replace('-', ' ').toUpperCase()}</div>
          <div class="tank-marker-level">${level.toFixed(0)}</div>
          <div class="tank-marker-unit">%</div>
        </div>
        <div class="tank-marker-pin" style="border-top-color:${color};"></div>
        <div class="tank-marker-valve ${valveOpen ? '' : 'closed'}"></div>
      </div>
    `;
  }

  _buildPopupHTML(village, level) {
    const color = getStatusColor(level);
    const statusText = getStatusText(level);
    const volume = Math.round((level / 100) * village.tankCapacity);

    return `
      <div class="map-popup">
        <div class="map-popup-title">${village.name}</div>
        <div class="map-popup-area">📍 ${village.area}</div>
        <div class="map-popup-level">
          <span style="font-family:var(--font-mono);font-size:0.85rem;font-weight:700;color:${color};">${level.toFixed(1)}%</span>
          <div class="map-popup-level-bar">
            <div class="map-popup-level-fill" style="width:${level}%;background:${color};"></div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:10px;font-size:0.65rem;">
          <div style="color:var(--text-muted);">Status: <strong style="color:${color};">${statusText}</strong></div>
          <div style="color:var(--text-muted);">Vol: <strong style="color:var(--text-secondary);">${formatNumber(volume)}L</strong></div>
          <div style="color:var(--text-muted);">Cap: <strong style="color:var(--text-secondary);">${formatNumber(village.tankCapacity)}L</strong></div>
          <div style="color:var(--text-muted);">Pop: <strong style="color:var(--text-secondary);">${village.population.toLocaleString()}</strong></div>
        </div>
        <button class="map-popup-inspect-btn" onclick="window._aquaNavigate('${village.id}')">
          🔍 Inspect Tank Details →
        </button>
      </div>
    `;
  }

  _initDashboard() {
    const wrapper = document.getElementById('dashboard-wrapper');
    if (!wrapper) return;
    this._dashboard = new DashboardOverlay(wrapper);
    this._dashboard.update({
      totalWaterStored: 0,
      activeTanks: 5,
      totalTanks: 5,
      totalAutoShutoffs: 0,
      alertCount: 0,
      totalWaterSaved: 0,
    });
  }

  /** Update a single tank marker + popup with live data */
  updateTank(tankId, data) {
    const village = VILLAGES.find(v => v.id === tankId);
    if (!village) return;

    const level = data.waterLevel ?? data.currentLevel ?? 0;
    const valveOpen = data.valveOpen !== false;

    // Update marker icon HTML
    const markerEl = this._markerEls.get(tankId);
    if (markerEl) {
      markerEl.innerHTML = this._buildMarkerHTML(village, level, valveOpen);
    }

    // Update popup HTML if open
    const marker = this._markers.get(tankId);
    if (marker) {
      const popup = marker.getPopup();
      if (popup && popup.isOpen()) {
        const el = document.getElementById(`popup-${tankId}`);
        if (el) el.innerHTML = this._buildPopupHTML(village, level);
      }
    }
  }

  /** Fly to a specific tank on the map */
  flyToTank(tankId) {
    const village = VILLAGES.find(v => v.id === tankId);
    if (!village || !this._map) return;

    this._map.flyTo(village.latlng, 15, {
      animate: true,
      duration: 1.2,
    });

    setTimeout(() => {
      const marker = this._markers.get(tankId);
      if (marker) marker.openPopup();
    }, 1300);
  }

  updateDashboard(analytics) {
    if (this._dashboard) this._dashboard.update(analytics);
  }

  destroy() {
    if (this._map) {
      this._map.remove();
      this._map = null;
    }
    this._markers.clear();
    this._markerEls.clear();
    this.container.innerHTML = '';
    this._dashboard = null;
    // Clean up global
    delete window._aquaNavigate;
  }
}
