import { api } from '../api.js';
import { VILLAGES, SENSOR_INTERVAL } from '../config.js';

class SensorSimulator {
  constructor() {
    this.state = new Map();
    this._timers = [];
    this._running = false;
    this._listeners = [];
    this._tankValves = new Map();
    this._initState();
  }

  _initState() {
    VILLAGES.forEach(v => {
      this.state.set(v.id, {
        tankId: v.id,
        waterLevel: 30 + Math.random() * 10,
        flowRate: 15 + Math.random() * 5,
        temperature: 22 + Math.random() * 6,
        valveOpen: true,

        fillRate: 1.0 + Math.random() * 0.5,
        drainRate: 0.45 + Math.random() * 0.2,
        noiseLevel: 0.15,
      });

      this._tankValves.set(v.id, true);
    });
  }

  start() {
    if (this._running) return;

    this._running = true;

    VILLAGES.forEach(v => {
      const offset = Math.random() * 500;

      setTimeout(() => {
        if (!this._running) return;

        const timer = setInterval(
          () => this._tick(v.id),
          SENSOR_INTERVAL
        );

        this._timers.push(timer);
      }, offset);
    });

    console.log('🌡️ Sensor simulator started — monitoring 5 tank clusters');
  }

  stop() {
    this._running = false;

    this._timers.forEach(t => clearInterval(t));
    this._timers = [];
  }

  setValveState(tankId, open) {
    this._tankValves.set(tankId, open);

    const s = this.state.get(tankId);

    if (s) {
      s.valveOpen = open;
    }
  }

  onUpdate(callback) {
    this._listeners.push(callback);

    return () => {
      const idx = this._listeners.indexOf(callback);

      if (idx > -1) {
        this._listeners.splice(idx, 1);
      }
    };
  }

  getReading(tankId) {
    return this.state.get(tankId);
  }

  getAllReadings() {
    return Array.from(this.state.values());
  }

  async _tick(tankId) {
    if (!this._running) return;

    const s = this.state.get(tankId);

    if (!s) return;

    const valveOpen =
      this._tankValves.get(tankId) ?? s.valveOpen;

    let levelChange;

    if (valveOpen) {
      levelChange =
        s.fillRate +
        (Math.random() - 0.5) * s.noiseLevel;
    } else {
      levelChange =
        -(s.drainRate + Math.random() * 0.1);
    }

    s.waterLevel = Math.max(
      0,
      Math.min(100, s.waterLevel + levelChange)
    );

    if (valveOpen) {
      const targetFlow = 20 + Math.random() * 15;

      s.flowRate =
        s.flowRate +
        (targetFlow - s.flowRate) * 0.2;

      s.flowRate +=
        (Math.random() - 0.5) * 1;

      s.flowRate = Math.max(
        0,
        Math.min(50, s.flowRate)
      );
    } else {
      s.flowRate = Math.max(
        0,
        s.flowRate * 0.7 - 0.5
      );
    }

    s.temperature +=
      (Math.random() - 0.5) * 0.2;

    s.temperature = Math.max(
      15,
      Math.min(45, s.temperature)
    );

    s.valveOpen = valveOpen;

    try {
      const result = await api.sendSensorData(
        s.tankId,
        s.waterLevel,
        s.flowRate,
        s.temperature,
        valveOpen
      );

      if (result?.pumpOn !== undefined) {
        const cloudValve = result.pumpOn;

        if (cloudValve !== valveOpen) {
          this._tankValves.set(
            tankId,
            cloudValve
          );

          s.valveOpen = cloudValve;

          console.log(
            `☁️ AWS CONTROL | ${tankId} | ${result.action} | PUMP ${cloudValve ? 'ON' : 'OFF'} | LEVEL ${s.waterLevel.toFixed(1)}%`
          );
        }
      }

      const reading = {
        ...s,
        timestamp: Date.now()
      };

      this._listeners.forEach(cb =>
        cb(tankId, reading)
      );

    } catch (err) {
      const reading = {
        ...s,
        timestamp: Date.now(),
        offline: true
      };

      this._listeners.forEach(cb =>
        cb(tankId, reading)
      );
    }
  }
}

export const sensorSimulator =
  new SensorSimulator();