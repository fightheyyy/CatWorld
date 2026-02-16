/**
 * Shared connection pools for WebSocket gateway.
 * Single source of truth — imported by gateway, handlers, bot-adapter, etc.
 */

const WebSocket = require('ws');

// userId -> Set<ws>
const userConnections = new Map();
// catId -> ws (or proxy)
const catConnections = new Map();
// groupId -> Set<{ ws, userId?, catId? }>
const groupSubscriptions = new Map();

function addUserConnection(userId, ws) {
  if (!userConnections.has(userId)) userConnections.set(userId, new Set());
  userConnections.get(userId).add(ws);
}

function removeUserConnection(userId, ws) {
  const conns = userConnections.get(userId);
  if (conns) {
    conns.delete(ws);
    if (conns.size === 0) userConnections.delete(userId);
  }
}

function sendToUser(userId, data) {
  const conns = userConnections.get(userId);
  if (!conns) return;
  const msg = JSON.stringify(data);
  conns.forEach(ws => {
    if (ws.readyState === WebSocket.OPEN) ws.send(msg);
  });
}

function sendToCat(catId, data) {
  const ws = catConnections.get(catId);
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
    return true;
  }
  return false;
}

function broadcastToUsers(data) {
  const msg = JSON.stringify(data);
  userConnections.forEach(conns => {
    conns.forEach(ws => {
      if (ws.readyState === WebSocket.OPEN) ws.send(msg);
    });
  });
}

function broadcastCatStatus(catId, online) {
  const { stmts } = require('../models/database');
  const cat = stmts.getCatById.get(catId);
  if (!cat) return;
  broadcastToUsers({
    type: 'cat_status',
    catId,
    catName: cat.name,
    online,
    mood: cat.mood,
    level: cat.level,
  });
}

function addGroupSubscriber(groupId, subscriber) {
  if (!groupSubscriptions.has(groupId)) groupSubscriptions.set(groupId, new Set());
  groupSubscriptions.get(groupId).add(subscriber);
}

function removeGroupSubscriber(ws) {
  groupSubscriptions.forEach(subs => {
    subs.forEach(sub => {
      if (sub.ws === ws) subs.delete(sub);
    });
  });
}

module.exports = {
  userConnections,
  catConnections,
  groupSubscriptions,
  addUserConnection,
  removeUserConnection,
  sendToUser,
  sendToCat,
  broadcastToUsers,
  broadcastCatStatus,
  addGroupSubscriber,
  removeGroupSubscriber,
};
