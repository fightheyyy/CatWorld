/**
 * Cat capability declaration handler.
 */

const { v4: uuidv4 } = require('uuid');
const { stmts } = require('../../models/database');

function handleDeclareCapabilities(ws, catId, data) {
  const { capabilities } = data;
  if (!Array.isArray(capabilities)) return;

  stmts.disableCatCapabilities.run(catId);

  for (const cap of capabilities) {
    if (!cap.name) continue;
    const id = uuidv4();
    stmts.upsertCapability.run(
      id, catId, cap.name,
      cap.description || '',
      cap.category || 'general',
      JSON.stringify(cap.inputSchema || {}),
      JSON.stringify(cap.outputSchema || {}),
      cap.pricePerCall || 0,
      cap.avgDurationMs || 0
    );
  }

  ws.send(JSON.stringify({ type: 'capabilities_ack', count: capabilities.length }));
}

module.exports = { handleDeclareCapabilities };
