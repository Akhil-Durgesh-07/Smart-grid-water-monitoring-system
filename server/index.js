/* ============================================================
   AquaWatch Cloud Server
   Express REST API + WebSocket for real-time communication
   ============================================================ */

import express from 'express';
import cors from 'cors';
import { WebSocketServer } from 'ws';
import http from 'http';
import { dataStore } from './dataStore.js';
import { tankController } from './tankController.js';

const app = express();
const PORT = 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Create HTTP server
const server = http.createServer(app);

// ============================================================
// WebSocket Server — Real-time push to connected clients
// ============================================================

const wss = new WebSocketServer({ server, path: '/ws' });
const clients = new Set();

wss.on('connection', (ws) => {
  clients.add(ws);
  console.log(`🔗 Client connected. Total clients: ${clients.size}`);

  // Send initial state to newly connected client
  ws.send(JSON.stringify({
    type: 'INIT',
    data: {
      tanks: dataStore.getAllTanks(),
      alerts: dataStore.getAlerts(),
      analytics: dataStore.getAnalytics(),
    },
  }));

  ws.on('close', () => {
    clients.delete(ws);
    console.log(`🔌 Client disconnected. Total clients: ${clients.size}`);
  });

  ws.on('error', (err) => {
    console.error('WebSocket error:', err.message);
    clients.delete(ws);
  });
});

/** Broadcast a message to all connected WebSocket clients */
function broadcast(message) {
  const data = JSON.stringify(message);
  clients.forEach(client => {
    if (client.readyState === 1) { // WebSocket.OPEN
      client.send(data);
    }
  });
}

// Listen for tank controller actions and broadcast them
tankController.onAction((action) => {
  broadcast({
    type: 'CONTROL_ACTION',
    data: action,
  });
});

// ============================================================
// REST API Routes — Cloud Endpoints
// ============================================================

/**
 * POST /api/sensor-data
 * Receive sensor readings from IoT sensors (simulated on frontend)
 * This is the main data ingestion endpoint
 */
app.post('/api/sensor-data', (req, res) => {
  const { tankId, waterLevel, flowRate, temperature } = req.body;

  if (!tankId || waterLevel === undefined) {
    return res.status(400).json({ error: 'Missing required fields: tankId, waterLevel' });
  }

  // Process through the control engine
  const result = tankController.processSensorData(tankId, {
    waterLevel: parseFloat(waterLevel),
    flowRate: parseFloat(flowRate) || 0,
    temperature: parseFloat(temperature) || 25,
  });

  if (!result) {
    return res.status(404).json({ error: `Tank ${tankId} not found` });
  }

  // Broadcast updated tank state to all connected dashboard clients
  broadcast({
    type: 'TANK_UPDATE',
    data: result.tank,
  });

  res.json({
    success: true,
    tank: result.tank,
    status: result.status,
  });
});

/**
 * GET /api/tanks
 * Get current state of all tanks
 */
app.get('/api/tanks', (req, res) => {
  res.json({
    tanks: dataStore.getAllTanks(),
    timestamp: Date.now(),
  });
});

/**
 * GET /api/tanks/:id
 * Get detailed info for a specific tank, including history
 */
app.get('/api/tanks/:id', (req, res) => {
  const tank = dataStore.getTank(req.params.id);
  if (!tank) {
    return res.status(404).json({ error: 'Tank not found' });
  }

  res.json({
    tank,
    history: dataStore.getHistory(req.params.id),
    alerts: dataStore.getAlerts(req.params.id),
  });
});

/**
 * POST /api/tanks/:id/control
 * Manual valve control — open or close a tank's valve
 */
app.post('/api/tanks/:id/control', (req, res) => {
  const { valveOpen } = req.body;

  if (valveOpen === undefined) {
    return res.status(400).json({ error: 'Missing required field: valveOpen' });
  }

  const tank = tankController.manualControl(req.params.id, valveOpen);

  if (!tank) {
    return res.status(404).json({ error: 'Tank not found' });
  }

  // Broadcast the valve change to all clients
  broadcast({
    type: 'TANK_UPDATE',
    data: tank,
  });

  console.log(`🎛️  Manual control: ${tank.name} — Valve ${valveOpen ? 'OPENED' : 'CLOSED'}`);

  res.json({ success: true, tank });
});

/**
 * GET /api/alerts
 * Get all system alerts
 */
app.get('/api/alerts', (req, res) => {
  const tankId = req.query.tankId || null;
  res.json({
    alerts: dataStore.getAlerts(tankId),
    timestamp: Date.now(),
  });
});

/**
 * GET /api/analytics
 * Get system-wide analytics and statistics
 */
app.get('/api/analytics', (req, res) => {
  res.json({
    ...dataStore.getAnalytics(),
    timestamp: Date.now(),
  });
});

/**
 * GET /api/health
 * Health check endpoint for monitoring
 */
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    uptime: process.uptime(),
    connectedClients: clients.size,
    tankCount: dataStore.getAllTanks().length,
    timestamp: Date.now(),
  });
});

// ============================================================
// Start Server
// ============================================================

server.listen(PORT, () => {
  console.log('');
  console.log('  ╔══════════════════════════════════════════╗');
  console.log('  ║   🌊 AquaWatch Cloud Server             ║');
  console.log('  ║   Smart Water Tank Monitoring System     ║');
  console.log('  ╠══════════════════════════════════════════╣');
  console.log(`  ║   REST API:   http://localhost:${PORT}/api  ║`);
  console.log(`  ║   WebSocket:  ws://localhost:${PORT}/ws     ║`);
  console.log(`  ║   Health:     http://localhost:${PORT}/api/health ║`);
  console.log('  ╚══════════════════════════════════════════╝');
  console.log('');
  console.log('  Monitoring 5 village water tanks...');
  console.log('  Waiting for sensor data...');
  console.log('');
});
