/**
 * Cat memory save handler.
 */

const { v4: uuidv4 } = require('uuid');
const { stmts } = require('../../models/database');

function handleSaveMemory(ws, catId, data) {
  const { userId, memoryType, content, importance } = data;
  if (!content) return;

  const id = uuidv4();
  stmts.createMemory.run(id, catId, userId || null, memoryType || 'general', content, importance || 5);
  ws.send(JSON.stringify({ type: 'memory_saved', memoryId: id }));
}

module.exports = { handleSaveMemory };
