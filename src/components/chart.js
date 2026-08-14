/* ============================================================
   Chart Component — Canvas-based line chart
   Shows water level history
   ============================================================ */

export class WaterLevelChart {
  constructor(container, options = {}) {
    this.container = container;
    this.options = {
      color: options.color || '#38bdf8',
      gridColor: 'rgba(255,255,255,0.04)',
      textColor: 'rgba(255,255,255,0.3)',
      maxPoints: options.maxPoints || 50,
      ...options,
    };
    this.data = [];
    this.canvas = null;
    this.ctx = null;
    this._init();
  }

  _init() {
    this.container.innerHTML = `
      <div class="chart-header">
        <span class="chart-title">📈 Water Level History</span>
        <div class="chart-legend">
          <span class="chart-legend-item">
            <span class="chart-legend-dot" style="background:${this.options.color}"></span>
            Level %
          </span>
          <span class="chart-legend-item">
            <span class="chart-legend-dot" style="background:rgba(239,68,68,0.7)"></span>
            Critical (95%)
          </span>
        </div>
      </div>
      <div class="chart-canvas-wrapper">
        <canvas id="water-chart"></canvas>
      </div>
    `;
    this.canvas = this.container.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    this._resize();
    window.addEventListener('resize', () => this._resize());
  }

  _resize() {
    const wrapper = this.container.querySelector('.chart-canvas-wrapper');
    const dpr = window.devicePixelRatio || 1;
    const w = wrapper.clientWidth;
    const h = wrapper.clientHeight;
    this.canvas.width = w * dpr;
    this.canvas.height = h * dpr;
    this.ctx.scale(dpr, dpr);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.render();
  }

  addPoint(level) {
    this.data.push({ level, time: Date.now() });
    if (this.data.length > this.options.maxPoints) this.data.shift();
    this.render();
  }

  setData(history) {
    this.data = history.map(h => ({ level: h.waterLevel, time: h.timestamp }));
    this.render();
  }

  render() {
    const canvas = this.canvas;
    const ctx = this.ctx;
    const w = canvas.width / (window.devicePixelRatio || 1);
    const h = canvas.height / (window.devicePixelRatio || 1);
    const pad = { top: 16, right: 16, bottom: 28, left: 36 };
    const plotW = w - pad.left - pad.right;
    const plotH = h - pad.top - pad.bottom;

    ctx.clearRect(0, 0, w, h);

    // Background
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.roundRect(0, 0, w, h, 8);
    ctx.fill();

    // Grid lines
    ctx.strokeStyle = this.options.gridColor;
    ctx.lineWidth = 1;
    [0, 25, 50, 75, 100].forEach(val => {
      const y = pad.top + plotH * (1 - val / 100);
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();
      ctx.fillStyle = this.options.textColor;
      ctx.font = '9px JetBrains Mono, monospace';
      ctx.fillText(`${val}%`, 2, y + 3);
    });

    // Critical threshold line
    const critY = pad.top + plotH * (1 - 95 / 100);
    ctx.strokeStyle = 'rgba(239,68,68,0.4)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(pad.left, critY);
    ctx.lineTo(pad.left + plotW, critY);
    ctx.stroke();
    ctx.setLineDash([]);

    if (this.data.length < 2) return;

    const xStep = plotW / (this.options.maxPoints - 1);

    // Area fill (gradient)
    const gradient = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotH);
    gradient.addColorStop(0, this.options.color + '40');
    gradient.addColorStop(1, this.options.color + '05');

    ctx.beginPath();
    this.data.forEach((d, i) => {
      const x = pad.left + (this.options.maxPoints - this.data.length + i) * xStep;
      const y = pad.top + plotH * (1 - d.level / 100);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });

    // Close area
    const lastX = pad.left + (this.options.maxPoints - 1) * xStep;
    const firstX = pad.left + (this.options.maxPoints - this.data.length) * xStep;
    ctx.lineTo(lastX, pad.top + plotH);
    ctx.lineTo(firstX, pad.top + plotH);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();

    // Line
    ctx.beginPath();
    ctx.strokeStyle = this.options.color;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    this.data.forEach((d, i) => {
      const x = pad.left + (this.options.maxPoints - this.data.length + i) * xStep;
      const y = pad.top + plotH * (1 - d.level / 100);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Dot at latest point
    const last = this.data[this.data.length - 1];
    const lx = pad.left + (this.options.maxPoints - 1) * xStep;
    const ly = pad.top + plotH * (1 - last.level / 100);
    ctx.beginPath();
    ctx.arc(lx, ly, 4, 0, Math.PI * 2);
    ctx.fillStyle = this.options.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}
