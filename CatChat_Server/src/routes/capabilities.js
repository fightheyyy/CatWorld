const express = require('express');
const { stmts } = require('../models/database');

const router = express.Router();

// Search capabilities by keyword
router.get('/search', (req, res) => {
  const q = `%${req.query.q || ''}%`;
  const results = stmts.searchCapabilities.all(q, q, q);
  res.json(results);
});

// List capabilities by category
router.get('/category/:category', (req, res) => {
  const results = stmts.getCapabilitiesByCategory.all(req.params.category);
  res.json(results);
});

// Get a specific cat's capabilities
router.get('/cat/:catId', (req, res) => {
  const results = stmts.getCatCapabilities.all(req.params.catId);
  res.json(results);
});

module.exports = router;
