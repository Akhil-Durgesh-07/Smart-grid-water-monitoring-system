/* ============================================================
   Tank Controller — Cloud Control Engine
   Processes sensor data & manages automatic valve control
   ============================================================ */

import { dataStore } from './dataStore.js';

const THRESHOLDS = {
  LOW: 20,
  HIGH: 80,
  WARNING: 90,
  CRITICAL: 95,
};

class TankController {
  constructor() {
    this.listeners = [];
    this._lastAlertTime = new Map(); // Prevent alert spam
  }

  /** Register a listener for control actions */
  onAction(callback) {
    this.listeners.push(callback);
  }

  /** Emit a control action to all listeners */
  _emit(action) {
    this.listeners.forEach(cb => cb(action));
  }

  /** Check if enough time passed to send another alert for a tank */
  _canAlert(tankId, type) {
    const key = `${tankId}-${type}`;
    const lastTime = this._lastAlertTime.get(key) || 0;
    const now = Date.now();
    if (now - lastTime < 10000) return false; // 10 second cooldown
    this._lastAlertTime.set(key, now);
    return true;
  }

  /**
   * Process incoming sensor data from a tank's IoT sensors.
   * This is the core cloud logic — analyze data, make decisions, issue commands.
   */
  processSensorData(tankId, sensorData) {
    // Step 1: Update the data store with new sensor readings
    const tank = dataStore.updateSensorData(tankId, sensorData);
    if (!tank) return null;

    const level = tank.currentLevel;

    // Step 2: Determine tank status based on water level
    let status = 'normal';
    if (level < THRESHOLDS.LOW) {
      status = 'low';
    } else if (level >= THRESHOLDS.CRITICAL) {
      status = 'critical';
    } else if (level >= THRESHOLDS.WARNING) {
      status = 'warning';
    } else if (level >= THRESHOLDS.HIGH) {
      status = 'high';
    }

    // Don't override manual status
    if (!tank.manualOverride) {
      tank.status = status;
    }

    // Step 3: AUTO-SHUTOFF — Critical threshold reached
    if (level >= THRESHOLDS.CRITICAL && tank.valveOpen && !tank.manualOverride) {
      dataStore.setValveState(tankId, false, false);

      if (this._canAlert(tankId, 'critical')) {
        dataStore.addAlert({
          tankId,
          type: 'critical',
          message: `⚠️ Auto-shutoff activated for ${tank.name}! Water level at ${level.toFixed(1)}%`,
        });
      }

      this._emit({
        type: 'VALVE_CLOSE',
        tankId,
        reason: 'auto_shutoff',
        level: level.toFixed(1),
        tankName: tank.name,
      });

      console.log(`🔴 AUTO-SHUTOFF: ${tank.name} — Level: ${level.toFixed(1)}%`);
    }

    // Step 4: AUTO-RESUME — Water consumed, level dropped
    if (level < THRESHOLDS.HIGH && !tank.valveOpen && !tank.manualOverride) {
      dataStore.setValveState(tankId, true, false);

      if (this._canAlert(tankId, 'resume')) {
        dataStore.addAlert({
          tankId,
          type: 'info',
          message: `✅ Valve reopened for ${tank.name}. Water level at ${level.toFixed(1)}%`,
        });
      }

      this._emit({
        type: 'VALVE_OPEN',
        tankId,
        reason: 'auto_resume',
        level: level.toFixed(1),
        tankName: tank.name,
      });

      console.log(`🟢 AUTO-RESUME: ${tank.name} — Level: ${level.toFixed(1)}%`);
    }

    // Step 5: LOW LEVEL ALERT
    if (level < THRESHOLDS.LOW && this._canAlert(tankId, 'low')) {
      dataStore.addAlert({
        tankId,
        type: 'warning',
        message: `⚡ Low water level in ${tank.name}: ${level.toFixed(1)}%`,
      });
    }

    // Step 6: WARNING ALERT (approaching critical)
    if (level >= THRESHOLDS.WARNING && level < THRESHOLDS.CRITICAL && this._canAlert(tankId, 'warning')) {
      dataStore.addAlert({
        tankId,
        type: 'warning',
        message: `⚠️ ${tank.name} approaching critical level: ${level.toFixed(1)}%`,
      });
    }

    return { tank, status };
  }

  /**
   * Manual valve control — override automatic behavior
   */
  manualControl(tankId, valveOpen) {
    const tank = dataStore.setValveState(tankId, valveOpen, true);
    if (!tank) return null;

    tank.status = valveOpen ? 'normal' : 'manual_off';

    dataStore.addAlert({
      tankId,
      type: 'info',
      message: `🔧 Manual ${valveOpen ? 'OPEN' : 'CLOSE'} — ${tank.name}`,
    });

    this._emit({
      type: valveOpen ? 'VALVE_OPEN' : 'VALVE_CLOSE',
      tankId,
      reason: 'manual',
      tankName: tank.name,
    });

    // Clear manual override after 30 seconds to allow auto-control to resume
    if (valveOpen) {
      setTimeout(() => {
        const current = dataStore.getTank(tankId);
        if (current && current.manualOverride) {
          current.manualOverride = false;
          console.log(`🔄 Manual override cleared for ${tank.name} — auto-control resumed`);
        }
      }, 30000);
    }

    return tank;
  }
}

export const tankController = new TankController();
