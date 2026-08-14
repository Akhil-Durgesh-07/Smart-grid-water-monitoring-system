/* ============================================================
   WebSocket Client — Real-time cloud updates
   ============================================================ */

import { getWsUrl } from './config.js';

class WsClient {
  constructor() {
    this.ws = null;
    this.listeners = new Map();
    this.reconnectDelay = 2000;
    this.maxReconnect = 10;
    this.reconnectCount = 0;
    this.connected = false;
  }

  connect() {
    try {
      const url = getWsUrl();
      this.ws = new WebSocket(url);

      this.ws.onopen = () => {
        console.log('🔗 WebSocket connected to cloud');
        this.connected = true;
        this.reconnectCount = 0;
        this._emit('connected', null);
      };

      this.ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          this._emit(msg.type, msg.data);
          this._emit('*', msg); // wildcard listener
        } catch (e) {
          console.warn('WS parse error:', e);
        }
      };

      this.ws.onclose = () => {
        this.connected = false;
        this._emit('disconnected', null);
        if (this.reconnectCount < this.maxReconnect) {
          this.reconnectCount++;
          console.log(`🔄 Reconnecting WebSocket (${this.reconnectCount})...`);
          setTimeout(() => this.connect(), this.reconnectDelay);
        }
      };

      this.ws.onerror = (err) => {
        console.warn('WebSocket error — using REST polling fallback');
        this._emit('error', err);
      };
    } catch (e) {
      console.warn('WebSocket not available, using REST polling');
    }
  }

  on(type, callback) {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, []);
    }
    this.listeners.get(type).push(callback);
    return () => this.off(type, callback);
  }

  off(type, callback) {
    const list = this.listeners.get(type) || [];
    const idx = list.indexOf(callback);
    if (idx > -1) list.splice(idx, 1);
  }

  _emit(type, data) {
    (this.listeners.get(type) || []).forEach(cb => cb(data));
  }

  disconnect() {
    if (this.ws) {
      this.reconnectCount = this.maxReconnect; // prevent auto-reconnect
      this.ws.close();
    }
  }
}

export const wsClient = new WsClient();
