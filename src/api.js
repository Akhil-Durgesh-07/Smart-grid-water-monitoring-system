/* ============================================================
   API Client — REST communication with Cloud Backend
   ============================================================ */

import { API_BASE } from './config.js';

class ApiClient {
  constructor() {
    this.baseUrl = API_BASE;
  }

  async _request(method, path, body = null) {
    const options = {
      method,
      headers: { 'Content-Type': 'application/json' },
    };
    if (body) {
      options.body = JSON.stringify(body);
    }

    try {
      const response = await fetch(`${this.baseUrl}${path}`, options);
      if (!response.ok) {
        const error = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(error.error || `HTTP ${response.status}`);
      }
      return await response.json();
    } catch (err) {
      console.error(`API Error [${method} ${path}]:`, err.message);
      throw err;
    }
  }

  /** Send sensor data to cloud */
  async sendSensorData(tankId, waterLevel, flowRate, temperature, pumpOn) {
    return this._request(
      'POST',
      `/tanks/${tankId}/reading`,
      {
        level: waterLevel,
        pumpOn,
        flow: flowRate,
        temperature
      }
    );
  }

  /** Get all tanks */
  async getAllTanks() {
    return this._request('GET', '/tanks');
  }

  /** Get a specific tank with history */
  async getTank(tankId) {
    return this._request('GET', `/tanks/${tankId}`);
  }

  /** Manual valve control */
  async controlValve(tankId, valveOpen) {
    return this._request('POST', `/tanks/${tankId}/control`, { valveOpen });
  }

  /** Get alerts */
  async getAlerts(tankId = null) {
    const query = tankId ? `?tankId=${tankId}` : '';
    return this._request('GET', `/alerts${query}`);
  }

  /** Get analytics */
  async getAnalytics() {
    return this._request('GET', '/analytics');
  }

  /** Health check */
  async healthCheck() {
    return this._request('GET', '/health');
  }
}

export const api = new ApiClient();
