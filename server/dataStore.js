/* ============================================================
   Data Store — In-Memory Cloud Database
   Simulates cloud database (Firebase/DynamoDB/CosmosDB)
   ============================================================ */

const VILLAGES = [
  { id: 'tank-1', name: 'Greenfield Village', population: 2500, tankCapacity: 10000, themeColor: '#10b981' },
  { id: 'tank-2', name: 'Riverside Town',     population: 4200, tankCapacity: 15000, themeColor: '#3b82f6' },
  { id: 'tank-3', name: 'Sunrise Colony',     population: 3800, tankCapacity: 12000, themeColor: '#f59e0b' },
  { id: 'tank-4', name: 'Hilltop Settlement', population: 1800, tankCapacity: 8000,  themeColor: '#ef4444' },
  { id: 'tank-5', name: 'Lakeview Township',  population: 3200, tankCapacity: 11000, themeColor: '#8b5cf6' },
];

class DataStore {
  constructor() {
    this.tanks = new Map();
    this.alerts = [];
    this.history = new Map();
    this._initTanks();
  }

  _initTanks() {
    VILLAGES.forEach(v => {
      const initialLevel = 15 + Math.random() * 25; // 15-40%
      this.tanks.set(v.id, {
        ...v,
        currentLevel: initialLevel,
        valveOpen: true,
        manualOverride: false,
        flowRate: 0,
        temperature: 22 + Math.random() * 6,
        lastUpdate: Date.now(),
        status: 'normal',
        totalWaterSaved: 0,
        totalWaterDistributed: 0,
        autoShutoffCount: 0,
      });
      this.history.set(v.id, []);
    });
  }

  getTank(id) {
    return this.tanks.get(id);
  }

  getAllTanks() {
    return Array.from(this.tanks.values());
  }

  updateSensorData(id, data) {
    const tank = this.tanks.get(id);
    if (!tank) return null;

    tank.currentLevel = Math.max(0, Math.min(100, data.waterLevel));
    tank.flowRate = data.flowRate;
    tank.temperature = data.temperature;
    tank.lastUpdate = Date.now();

    // Track total water distributed
    if (tank.valveOpen && tank.flowRate > 0) {
      tank.totalWaterDistributed += tank.flowRate * 0.033;
    }

    // Add to history (keep last 100 readings)
    const hist = this.history.get(id);
    hist.push({
      timestamp: Date.now(),
      waterLevel: tank.currentLevel,
      flowRate: tank.flowRate,
      temperature: tank.temperature,
      valveOpen: tank.valveOpen,
    });
    if (hist.length > 100) hist.shift();

    return tank;
  }

  setValveState(id, open, isManual = false) {
    const tank = this.tanks.get(id);
    if (!tank) return null;

    const wasOpen = tank.valveOpen;
    tank.valveOpen = open;
    tank.manualOverride = isManual;

    // Track water saved when auto-shutoff closes valve
    if (wasOpen && !open && !isManual) {
      tank.totalWaterSaved += tank.flowRate * 2; // estimated savings
      tank.autoShutoffCount++;
    }

    return tank;
  }

  addAlert(alert) {
    this.alerts.unshift({
      ...alert,
      id: `alert-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      timestamp: Date.now(),
      read: false,
    });
    // Keep last 50 alerts
    if (this.alerts.length > 50) this.alerts.pop();
  }

  getAlerts(tankId = null) {
    if (tankId) {
      return this.alerts.filter(a => a.tankId === tankId);
    }
    return this.alerts;
  }

  getHistory(id) {
    return this.history.get(id) || [];
  }

  getAnalytics() {
    const tanks = this.getAllTanks();
    const totalWater = tanks.reduce((sum, t) => sum + (t.currentLevel / 100) * t.tankCapacity, 0);
    const totalSaved = tanks.reduce((sum, t) => sum + t.totalWaterSaved, 0);
    const totalDistributed = tanks.reduce((sum, t) => sum + t.totalWaterDistributed, 0);
    const activeTanks = tanks.filter(t => t.valveOpen).length;
    const criticalTanks = tanks.filter(t => t.status === 'critical').length;
    const totalShutoffs = tanks.reduce((sum, t) => sum + t.autoShutoffCount, 0);

    return {
      totalWaterStored: Math.round(totalWater),
      totalWaterSaved: Math.round(totalSaved),
      totalWaterDistributed: Math.round(totalDistributed),
      activeTanks,
      totalTanks: tanks.length,
      criticalTanks,
      totalAutoShutoffs: totalShutoffs,
      alertCount: this.alerts.length,
      systemHealth: criticalTanks === 0 ? 'operational' : 'attention_needed',
    };
  }
}

export const dataStore = new DataStore();
