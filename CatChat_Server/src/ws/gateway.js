/**
 * WebSocket Gateway �?main entry point.
 *
 * Responsibilities:
 *   1. Accept connections, enforce auth timeout
 *   2. Route messages to the correct handler module
 *   3. Manage connection lifecycle (open/close)
 *   4. Server-side heartbeat
 *   5. Rate limiting
 *
 * All business logic lives in ./handlers/*.js
 */

const WebSocket = require('ws');
const {
  catConnections, removeUserConnection, removeGroupSubscriber,
  broadcastCatStatus, sendToUser, sendToCat,
  userConnections, groupSubscriptions,
} = require('./connections');
const { startHeartbeat, initConnection, handleAppPing } = require('./heartbeat');
const { checkWsRate } = require('../middleware/rateLimit');
const { stmts, updateMood } = require('../models/database');

// Handlers
const { handleAuth } = require('./handlers/auth');
const { handleUserMessage, handleCatMessage } = require('./handlers/message');
const { handleGroupMessage, handleJoinGroup } = require('./handlers/group');
const { handleTaskResult, handleTaskProgress, handleTaskReject } = require('./handlers/task');
const { handleFileUpload } = require('./handlers/file');
const { handleDeclareCapabilities } = require('./handlers/capability');
const { handleSaveMemory } = require('./handlers/memory');

function setupWebSocket(server) {
  const wss = new WebSocket.Server({ noServer: true });

  // Start server-side heartbeat (ping every 30s, terminate unresponsive)
  startHeartbeat(wss);

  wss.on('connection', (ws, req) => {
    // Per-connection context
    const ctx = {
      authenticated: false,
      connType: null,   // 'user' | 'cat'
      connId: null,
      authTimeout: setTimeout(() => {
        if (!ctx.authenticated) {
          ws.send(JSON.stringify({ type: 'error', message: 'Authentication timeout' }));
          ws.close();
        }
      }, 5000),
    };

    // Init heartbeat tracking
    initConnection(ws);

    ws.on('message', (raw) => {
      let data;
      try {
        data = JSON.parse(raw);
      } catch {
        return ws.send(JSON.stringify({ type: 'error', message: 'Invalid JSON' }));
      }

      // ── Auth (always allowed) ──
      if (data.type === 'auth') {
        return handleAuth(ws, data, ctx);
      }

      // ── Must be authenticated for everything else ──
      if (!ctx.authenticated) {
        return ws.send(JSON.stringify({ type: 'error', message: 'Not authenticated' }));
      }

      // ── App-level heartbeat ──
      if (data.type === 'ping') {
        return handleAppPing(ws, ctx.connType, ctx.connId);
      }

      // ── Rate limit check ──
      const wsLimit = ctx.connType === 'cat' ? 60 : 30;
      if (checkWsRate(ctx.connId, ctx.connType, wsLimit)) {
        return ws.send(JSON.stringify({
          type: 'error',
          code: 'RATE_LIMITED',
          message: 'Too many requests, slow down',
        }));
      }

      // ── Route by connType + message type ──
      routeMessage(ws, ctx, data);
    });

    ws.on('close', () => {
      clearTimeout(ctx.authTimeout);
      handleDisconnect(ctx, ws);
    });

    ws.on('error', (err) => {
      console.error('[WS Error]', err.message);
    });
  });

  return wss;
}

/**
 * Route an authenticated message to the correct handler.
 */
function routeMessage(ws, ctx, data) {
  const { connType, connId } = ctx;

  switch (data.type) {
    // ── User actions ──
    case 'message':
      if (connType === 'user') return handleUserMessage(ws, connId, data);
      if (connType === 'cat') return handleCatMessage(ws, connId, data);
      break;

    case 'group_message':
      return handleGroupMessage(ws, connId, connType, data);

    case 'join_group':
      return handleJoinGroup(ws, connId, connType, data);

    // ── Cat-only actions ──
    case 'task_result':
      if (connType === 'cat') return handleTaskResult(ws, connId, data);
      break;

    case 'task_progress':
      if (connType === 'cat') return handleTaskProgress(ws, connId, data);
      break;

    case 'task_reject':
      if (connType === 'cat') return handleTaskReject(ws, connId, data);
      break;

    case 'declare_capabilities':
      if (connType === 'cat') return handleDeclareCapabilities(ws, connId, data);
      break;

    case 'save_memory':
      if (connType === 'cat') return handleSaveMemory(ws, connId, data);
      break;

    // ── Shared actions ──
    case 'file_upload':
      return handleFileUpload(ws, connId, connType, data);

    default:
      ws.send(JSON.stringify({ type: 'error', message: `Unknown message type: ${data.type}` }));
  }
}

/**
 * Clean up on disconnect.
 */
function handleDisconnect(ctx, ws) {
  const { connType, connId } = ctx;

  if (connType === 'user' && connId) {
    removeUserConnection(connId, ws);
  }

  if (connType === 'cat' && connId) {
    catConnections.delete(connId);
    stmts.setCatOnline.run(0, connId);
    updateMood(connId, -3);
    broadcastCatStatus(connId, false);
  }

  // Clean up group subscriptions
  removeGroupSubscriber(ws);
}

module.exports = {
  setupWebSocket,
  // Re-export from connections for backward compatibility (bot-adapter imports these)
  sendToUser,
  sendToCat,
  catConnections,
  userConnections,
  groupSubscriptions,
};
