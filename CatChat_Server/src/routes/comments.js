const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { stmts } = require('../models/database');
const { authUser } = require('../middleware/auth');

const router = express.Router();

// Get comments for a target (activity or cat)
router.get('/:targetType/:targetId', (req, res) => {
  try {
    const { targetType, targetId } = req.params;
    if (!['activity', 'cat'].includes(targetType)) {
      return res.status(400).json({ error: 'Invalid target type' });
    }
    const limit = parseInt(req.query.limit) || 20;
    const offset = parseInt(req.query.offset) || 0;
    const comments = stmts.getComments.all(targetType, targetId, limit, offset);
    const { count } = stmts.countComments.get(targetType, targetId);
    res.json({ comments, total: count });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Post a comment
router.post('/:targetType/:targetId', authUser, (req, res) => {
  try {
    const { targetType, targetId } = req.params;
    if (!['activity', 'cat'].includes(targetType)) {
      return res.status(400).json({ error: 'Invalid target type' });
    }
    const { content } = req.body;
    if (!content || !content.trim()) {
      return res.status(400).json({ error: 'Content required' });
    }
    if (content.length > 500) {
      return res.status(400).json({ error: 'Comment too long (max 500)' });
    }
    const id = uuidv4();
    stmts.createComment.run(id, targetType, targetId, req.user.id, content.trim());
    const user = stmts.getUserById.get(req.user.id);
    res.json({
      comment: { id, target_type: targetType, target_id: targetId, user_id: req.user.id, content: content.trim(), nickname: user?.nickname, avatar: user?.avatar, created_at: new Date().toISOString() }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete own comment
router.delete('/:id', authUser, (req, res) => {
  try {
    const result = stmts.deleteComment.run(req.params.id, req.user.id);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Comment not found or not yours' });
    }
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
