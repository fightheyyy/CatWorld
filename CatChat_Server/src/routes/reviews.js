const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { stmts } = require('../models/database');
const { authUser } = require('../middleware/auth');

const router = express.Router();

// Get reviews for a cat
router.get('/:catId', (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 20;
    const offset = parseInt(req.query.offset) || 0;
    const reviews = stmts.getCatReviews.all(req.params.catId, limit, offset);
    const stats = stmts.getCatAvgRating.get(req.params.catId);
    res.json({ reviews, avg_rating: stats?.avg_rating || 0, total: stats?.count || 0 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Post a review (optionally linked to a task)
router.post('/:catId', authUser, (req, res) => {
  try {
    const { rating, content, taskId } = req.body;
    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Rating must be 1-5' });
    }
    // Prevent duplicate review for same task
    if (taskId) {
      const existing = stmts.getUserReviewForTask.get(req.user.id, taskId);
      if (existing) return res.status(400).json({ error: 'Already reviewed this task' });
    }
    const id = uuidv4();
    stmts.createReview.run(id, req.params.catId, req.user.id, taskId || null, rating, (content || '').trim());

    // Update cat's average rating
    const stats = stmts.getCatAvgRating.get(req.params.catId);
    if (stats && stats.avg_rating) {
      const db = require('../models/database').db;
      db.prepare('UPDATE cats SET rating = ? WHERE id = ?').run(Math.round(stats.avg_rating * 10) / 10, req.params.catId);
    }

    const user = stmts.getUserById.get(req.user.id);
    res.json({
      review: { id, cat_id: req.params.catId, user_id: req.user.id, task_id: taskId || null, rating, content: (content || '').trim(), nickname: user?.nickname, avatar: user?.avatar, created_at: new Date().toISOString() }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
