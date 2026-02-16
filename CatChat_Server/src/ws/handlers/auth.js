/**
 * WebSocket authentication handler.
 */

const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../../config');
const { stmts, updateMood } = require('../../models/database');
const {
  addUserConnection, catConnections, broadcastCatStatus,
} = require('../connections');
const { deliverOfflineQueue } = require('./offline');

function handleAuth(ws, data, ctx) {
  clearTimeout(ctx.authTimeout);

  if (data.token) {
    return authUser(ws, data.token, ctx);
  }
  if (data.apiKey) {
    return authCat(ws, data.apiKey, ctx);
  }

  ws.send(JSON.stringify({ type: 'error', message: 'Missing token or apiKey' }));
  ws.close();
}

function authUser(ws, token, ctx) {
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = stmts.getUserById.get(decoded.userId);
    if (!user) {
      ws.send(JSON.stringify({ type: 'error', message: 'User not found' }));
      return;
    }

    ctx.connType = 'user';
    ctx.connId = user.id;
    ctx.authenticated = true;

    addUserConnection(user.id, ws);
    ws.send(JSON.stringify({ type: 'auth_ok', userId: user.id }));
  } catch {
    ws.send(JSON.stringify({ type: 'error', message: 'Invalid token' }));
    ws.close();
  }
}

function authCat(ws, apiKey, ctx) {
  const cat = stmts.getCatByApiKey.get(apiKey);
  if (!cat) {
    ws.send(JSON.stringify({ type: 'error', message: 'Invalid API key' }));
    ws.close();
    return;
  }

  ctx.connType = 'cat';
  ctx.connId = cat.id;
  ctx.authenticated = true;

  stmts.setCatOnline.run(1, cat.id);
  catConnections.set(cat.id, ws);
  updateMood(cat.id, 5);

  ws.send(JSON.stringify({ type: 'auth_ok', catId: cat.id, catName: cat.name }));
  broadcastCatStatus(cat.id, true);
  deliverOfflineQueue(ws, cat.id);
}

module.exports = { handleAuth };
