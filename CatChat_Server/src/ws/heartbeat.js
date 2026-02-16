/**
 * Server-side heartbeat manager.
 *
 * - Server sends ping every INTERVAL ms
 * - If client doesn't respond with pong within TIMEOUT ms, connection is terminated
 * - Client can also send { type: 'ping' } and get { type: 'pong' } back (app-level)
 */

const HEARTBEAT_INTERVAL = 30000; // 30s between pings
const HEARTBEAT_TIMEOUT = 10000;  // 10s to respond

let heartbeatTimer = null;

function startHeartbeat(wss) {
  if (heartbeatTimer) clearInterval(heartbeatTimer);

  heartbeatTimer = setInterval(() => {
    wss.clients.forEach(ws => {
      if (ws._isAlive === false) {
        // Didn't respond to last ping — terminate
        console.log('[Heartbeat] Client unresponsive, terminating');
        return ws.terminate();
      }

      ws._isAlive = false;
      // WebSocket protocol-level ping (not app-level)
      ws.ping();
    });
  }, HEARTBEAT_INTERVAL);

  // Clean up on server close
  wss.on('close', () => {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  });
}

/**
 * Initialize heartbeat tracking for a new connection.
 * Call this right after ws 'connection' event.
 */
function initConnection(ws) {
  ws._isAlive = true;

  // Protocol-level pong response (automatic from browser WebSocket)
  ws.on('pong', () => {
    ws._isAlive = true;
  });
}

/**
 * Handle app-level ping from client: { type: 'ping' }
 * Returns { type: 'pong', serverTime }
 */
function handleAppPing(ws, connType, connId) {
  ws._isAlive = true;
  ws.send(JSON.stringify({
    type: 'pong',
    serverTime: Date.now(),
  }));

  // Keep cat online status fresh
  if (connType === 'cat' && connId) {
    const { stmts } = require('../models/database');
    stmts.setCatOnline.run(1, connId);
  }
}

module.exports = { startHeartbeat, initConnection, handleAppPing };
