/**
 * File upload handler (via WebSocket base64).
 */

const { v4: uuidv4 } = require('uuid');
const path = require('path');
const fs = require('fs');
const { stmts } = require('../../models/database');

const UPLOAD_DIR = path.join(__dirname, '../../../uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

function handleFileUpload(ws, senderId, senderType, data) {
  const { filename, mimeType, base64Data, contextType, contextId } = data;
  if (!filename || !base64Data) {
    return ws.send(JSON.stringify({ type: 'error', message: 'Missing filename or data' }));
  }

  // Max 50MB base64 ≈ 37MB file
  if (base64Data.length > 50 * 1024 * 1024) {
    return ws.send(JSON.stringify({ type: 'error', message: 'File too large (max 50MB)' }));
  }

  const fileId = uuidv4();
  const ext = path.extname(filename) || '';
  const storageName = `${fileId}${ext}`;
  const storagePath = path.join(UPLOAD_DIR, storageName);

  try {
    const buffer = Buffer.from(base64Data, 'base64');
    fs.writeFileSync(storagePath, buffer);

    stmts.createFile.run(
      fileId, senderType, senderId, filename,
      mimeType || 'application/octet-stream',
      buffer.length, storageName,
      contextType || null, contextId || null
    );

    ws.send(JSON.stringify({
      type: 'file_uploaded',
      fileId, filename,
      size: buffer.length,
      url: `/api/files/${fileId}`,
    }));
  } catch (err) {
    ws.send(JSON.stringify({ type: 'error', message: `File upload failed: ${err.message}` }));
  }
}

module.exports = { handleFileUpload };
