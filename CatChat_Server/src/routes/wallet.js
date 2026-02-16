const express = require('express');
const { stmts } = require('../models/database');
const { authUser } = require('../middleware/auth');

const router = express.Router();

// Get balance
router.get('/balance', authUser, (req, res) => {
  try {
    const { balance } = stmts.getBalance.get(req.user.id);
    res.json({ balance });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Recharge (simplified, no real payment)
router.post('/recharge', authUser, (req, res) => {
  try {
    const { amount } = req.body;
    if (!amount || amount <= 0) return res.status(400).json({ error: 'Invalid amount' });

    stmts.updateBalance.run(amount, req.user.id);
    const { balance } = stmts.getBalance.get(req.user.id);
    res.json({ balance, message: `Recharged ${amount} catcoins` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Transaction history
router.get('/transactions', authUser, (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 20;
    const offset = parseInt(req.query.offset) || 0;
    const txs = stmts.getUserTransactions.all(req.user.id, req.user.id, limit, offset);
    res.json({ transactions: txs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;