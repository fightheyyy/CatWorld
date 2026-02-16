const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { stmts } = require('../models/database');
const { authUser } = require('../middleware/auth');

const router = express.Router();

// Get global activity feed
router.get('/', (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 20;
    const offset = parseInt(req.query.offset) || 0;
    const activities = stmts.getActivities.all(limit, offset);
    res.json({ activities });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get activities for a specific cat
router.get('/cat/:catId', (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 20;
    const activities = stmts.getCatActivities.all(req.params.catId, limit);
    res.json({ activities });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Like an activity
router.post('/:id/like', authUser, (req, res) => {
  try {
    const existing = stmts.getUserLikes.all(req.user.id).find(l => l.activity_id === req.params.id);
    if (existing) {
      stmts.unlikeActivity.run(req.params.id, req.user.id);
      stmts.decrementLikes.run(req.params.id);
      res.json({ liked: false });
    } else {
      stmts.likeActivity.run(uuidv4(), req.params.id, req.user.id);
      stmts.incrementLikes.run(req.params.id);
      res.json({ liked: true });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get user's liked activity IDs
router.get('/my/likes', authUser, (req, res) => {
  try {
    const likes = stmts.getUserLikes.all(req.user.id);
    res.json({ likes: likes.map(l => l.activity_id) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
