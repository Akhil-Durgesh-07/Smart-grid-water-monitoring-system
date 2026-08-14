/* ============================================================
   Village & Tank Configuration
   Real Hyderabad area locations for Leaflet map
   ============================================================ */

export const VILLAGES = [
  {
    id: 'tank-1',
    name: 'Green Valley',
    shortName: 'Green Valley',
    description: 'HITEC City Water Distribution Zone',
    area: 'HITEC City, Hyderabad',
    themeColor: '#06b6d4',
    themeGradient: 'linear-gradient(135deg, #06b6d4, #0284c7)',
    population: 4200,
    tankCapacity: 15000,
    // Real Hyderabad coords: HITEC City area
    latlng: [17.4435, 78.3772],
    mapZoom: 14,
  },
  {
    id: 'tank-2',
    name: 'Riverdale',
    shortName: 'Riverdale',
    description: 'Borabanda Water Supply Zone',
    area: 'Borabanda, Hyderabad',
    themeColor: '#10b981',
    themeGradient: 'linear-gradient(135deg, #10b981, #059669)',
    population: 3100,
    tankCapacity: 12000,
    // Borabanda / Moosapet area
    latlng: [17.4580, 78.4050],
    mapZoom: 14,
  },
  {
    id: 'tank-3',
    name: 'Sunrise Nagar',
    shortName: 'Sunrise',
    description: 'Jubilee Hills Water Supply Zone',
    area: 'Jubilee Hills, Hyderabad',
    themeColor: '#f59e0b',
    themeGradient: 'linear-gradient(135deg, #f59e0b, #d97706)',
    population: 5800,
    tankCapacity: 20000,
    // Jubilee Hills
    latlng: [17.4310, 78.4100],
    mapZoom: 14,
  },
  {
    id: 'tank-4',
    name: 'Lakshmi Puram',
    shortName: 'Lakshmi Pur',
    description: 'Gachibowli Water Distribution Zone',
    area: 'Gachibowli, Hyderabad',
    themeColor: '#8b5cf6',
    themeGradient: 'linear-gradient(135deg, #8b5cf6, #7c3aed)',
    population: 3800,
    tankCapacity: 14000,
    // Gachibowli
    latlng: [17.4401, 78.3489],
    mapZoom: 14,
  },
  {
    id: 'tank-5',
    name: 'Hill View',
    shortName: 'Hill View',
    description: 'Banjara Hills Water Supply Zone',
    area: 'Banjara Hills, Hyderabad',
    themeColor: '#ef4444',
    themeGradient: 'linear-gradient(135deg, #ef4444, #dc2626)',
    population: 2900,
    tankCapacity: 11000,
    // Banjara Hills / Fateh Nagar
    latlng: [17.4156, 78.4347],
    mapZoom: 14,
  },
];

/* Threshold levels for tank control */
export const THRESHOLDS = {
  LOW: 20,
  NORMAL: 50,
  HIGH: 80,
  WARNING: 85,
  CRITICAL: 90,
};

/* Hyderabad map center */
export const MAP_CENTER = [17.4399, 78.3900];
export const MAP_DEFAULT_ZOOM = 13;

/* API Configuration */
export const API_BASE = 'https://8pl8p4zqxi.execute-api.us-east-1.amazonaws.com/prod';
export const SENSOR_INTERVAL = 2000; // milliseconds

/* Helper functions */
export function getWsUrl() {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.hostname}:3001/ws`;
}

export function getStatusColor(level) {
  if (level >= THRESHOLDS.CRITICAL) return '#ef4444';
  if (level >= THRESHOLDS.WARNING) return '#f97316';
  if (level >= THRESHOLDS.HIGH) return '#f59e0b';
  if (level < THRESHOLDS.LOW) return '#f97316';
  return '#06b6d4';
}

export function getStatusLabel(level) {
  if (level >= THRESHOLDS.CRITICAL) return 'critical';
  if (level >= THRESHOLDS.WARNING) return 'warning';
  if (level >= THRESHOLDS.HIGH) return 'high';
  if (level < THRESHOLDS.LOW) return 'low';
  return 'normal';
}

export function getStatusText(level) {
  if (level >= THRESHOLDS.CRITICAL) return 'CRITICAL';
  if (level >= THRESHOLDS.WARNING) return 'WARNING';
  if (level >= THRESHOLDS.HIGH) return 'HIGH';
  if (level < THRESHOLDS.LOW) return 'LOW';
  return 'NORMAL';
}

export function formatTime(timestamp) {
  const d = new Date(timestamp);
  return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function formatNumber(num) {
  return new Intl.NumberFormat('en-US').format(Math.round(num));
}

export function getVillageById(id) {
  return VILLAGES.find(v => v.id === id);
}
