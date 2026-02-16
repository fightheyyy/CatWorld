/**
 * Offline message queue delivery.
 */

const { stmts } = require('../../models/database');

function deliverOfflineQueue(ws, catId) {
  const queued = stmts.getOfflineQueue.all(catId);
  if (queued.length === 0) return;

  ws.send(JSON.stringify({ type: 'offline_queue_start', count: queued.length }));

  for (const item of queued) {
    try {
      const payload = JSON.parse(item.payload);
      payload._offlineQueued = true;
      payload._queuedAt = item.created_at;
      ws.send(JSON.stringify(payload));
      stmts.markDelivered.run(item.id);
    } catch (err) {
      console.error('[Offline Queue] Failed to deliver:', err.message);
    }
  }

  ws.send(JSON.stringify({ type: 'offline_queue_end', delivered: queued.length }));
  stmts.cleanOldOffline.run();
}

module.exports = { deliverOfflineQueue };
