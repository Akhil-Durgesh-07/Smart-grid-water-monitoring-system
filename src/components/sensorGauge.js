/* ============================================================
   Sensor Gauge Component — Animated circular gauge
   ============================================================ */

export class SensorGauge {
  constructor(container, config) {
    this.container = container;
    this.config = {
      label: config.label || 'Sensor',
      icon: config.icon || '📡',
      unit: config.unit || '',
      min: config.min ?? 0,
      max: config.max ?? 100,
      color: config.color || '#38bdf8',
      decimals: config.decimals ?? 1,
      id: config.id || 'gauge-' + Math.random().toString(36).substr(2, 5),
    };
    this.value = 0;
    this._render();
  }

  _render() {
    const radius = 42;
    const circumference = 2 * Math.PI * radius;
    this.circumference = circumference;

    this.container.innerHTML = `
      <div class="sensor-gauge" id="${this.config.id}">
        <div class="gauge-ring-wrapper">
          <svg class="gauge-svg" viewBox="0 0 100 100">
            <circle class="gauge-track" cx="50" cy="50" r="${radius}"
              stroke-dasharray="${circumference * 0.75} ${circumference * 0.25}"
              stroke-dashoffset="${circumference * 0.125}"
              transform="rotate(135 50 50)"/>
            <circle class="gauge-fill" cx="50" cy="50" r="${radius}"
              stroke="${this.config.color}"
              stroke-dasharray="${circumference * 0.75} ${circumference * 0.25}"
              stroke-dashoffset="${circumference}"
              transform="rotate(135 50 50)"
              style="filter: drop-shadow(0 0 4px ${this.config.color}80)"/>
          </svg>
          <div class="gauge-center">
            <div class="gauge-icon">${this.config.icon}</div>
            <div class="gauge-value" id="${this.config.id}-val">0</div>
            <div class="gauge-unit">${this.config.unit}</div>
          </div>
        </div>
        <div class="gauge-label">${this.config.label}</div>
      </div>
    `;

    this.fillEl = this.container.querySelector('.gauge-fill');
    this.valueEl = this.container.querySelector(`#${this.config.id}-val`);
  }

  update(value) {
    this.value = value;
    const pct = Math.max(0, Math.min(1, (value - this.config.min) / (this.config.max - this.config.min)));
    const arcLength = this.circumference * 0.75;
    const offset = this.circumference - (arcLength * pct) - this.circumference * 0.25;

    if (this.fillEl) {
      this.fillEl.style.strokeDashoffset = offset;
    }
    if (this.valueEl) {
      this.valueEl.textContent = value.toFixed(this.config.decimals);
    }
  }
}
