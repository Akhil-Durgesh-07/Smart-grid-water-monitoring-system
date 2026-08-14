/* ============================================================
   Dashboard Overlay Component — Bottom bar on Map View
   Shows system-wide stats for all 5 tanks
   ============================================================ */

import { formatNumber } from '../config.js';

export class DashboardOverlay {
  constructor(container) {
    this.container = container;
    this._analytics = {};
    this._render();
  }

  _render() {
    this.container.innerHTML = `
      <div class="dashboard-overlay" id="dashboard-overlay">
        <div class="dashboard-card">
          <div class="dashboard-icon blue">💧</div>
          <div class="dashboard-info">
            <h4 id="db-stored">—</h4>
            <p>Litres Stored</p>
          </div>
        </div>
        <div class="dashboard-card">
          <div class="dashboard-icon green">✅</div>
          <div class="dashboard-info">
            <h4 id="db-active">—</h4>
            <p>Tanks Filling</p>
          </div>
        </div>
        <div class="dashboard-card">
          <div class="dashboard-icon amber">🛑</div>
          <div class="dashboard-info">
            <h4 id="db-shutoffs">—</h4>
            <p>Auto Shutoffs</p>
          </div>
        </div>
        <div class="dashboard-card">
          <div class="dashboard-icon red">🚨</div>
          <div class="dashboard-info">
            <h4 id="db-alerts">—</h4>
            <p>Active Alerts</p>
          </div>
        </div>
        <div class="dashboard-card">
          <div class="dashboard-icon purple">💾</div>
          <div class="dashboard-info">
            <h4 id="db-saved">—</h4>
            <p>Litres Saved</p>
          </div>
        </div>
      </div>
    `;
  }

  update(analytics) {
    this._analytics = analytics;
    const safe = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    safe('db-stored', formatNumber(analytics.totalWaterStored));
    safe('db-active', `${analytics.activeTanks} / ${analytics.totalTanks}`);
    safe('db-shutoffs', analytics.totalAutoShutoffs || 0);
    safe('db-alerts', analytics.alertCount || 0);
    safe('db-saved', formatNumber(analytics.totalWaterSaved || 0));
  }
}
