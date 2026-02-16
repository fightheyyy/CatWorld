const express = require('express');
const path = require('path');
const fs = require('fs');
const { stmts } = require('../models/database');

const router = express.Router();
const UPLOAD_DIR = path.join(__dirname, '../../uploads');

// Download file by ID
router.get('/:fileId', (req, res) => {
  const file = stmts.getFileById.get(req.params.fileId);
  if (!file) return res.status(404).json({ error: 'File not found' });

  const filePath = path.join(UPLOAD_DIR, file.storage_path);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File missing from storage' });

  res.setHeader('Content-Type', file.mime_type);
  res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(file.filename)}"`);
  res.setHeader('Content-Length', file.size);
  fs.createReadStream(filePath).pipe(res);
});

// Get file metadata
router.get('/:fileId/meta', (req, res) => {
  const file = stmts.getFileById.get(req.params.fileId);
  if (!file) return res.status(404).json({ error: 'File not found' });
  res.json(file);
});

// List files by context (conversation/group/task)
router.get('/context/:type/:id', (req, res) => {
  const files = stmts.getFilesByContext.all(req.params.type, req.params.id);
  res.json(files);
});

module.exports = router;
