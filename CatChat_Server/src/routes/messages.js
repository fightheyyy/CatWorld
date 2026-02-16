const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { stmts, getOrCreateConversation } = require('../models/database');
const { authUser } = require('../middleware/auth');

const router = express.Router();

// Get user's conversations
router.get('/conversations', authUser, (req, res) => {
  try {
    const convs = stmts.getUserConversations.all(req.user.id);
    res.json({ conversations: convs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get messages in a conversation
router.get('/conversations/:catId', authUser, (req, res) => {
  try {
    const conv = getOrCreateConversation(req.user.id, req.params.catId);
    const limit = parseInt(req.query.limit) || 50;
    const offset = parseInt(req.query.offset) || 0;
    const messages = stmts.getMessages.all(conv.id, limit, offset);
    stmts.resetUnread.run(conv.id);
    res.json({ conversation: conv, messages });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Send a message to a cat (via REST, WebSocket is preferred)
router.post('/send/:catId', authUser, (req, res) => {
  try {
    const { content, msgType } = req.body;
    if (!content) return res.status(400).json({ error: 'Content required' });

    const cat = stmts.getCatById.get(req.params.catId);
    if (!cat) return res.status(404).json({ error: 'Cat not found' });

    const conv = getOrCreateConversation(req.user.id, cat.id);
    const msgId = uuidv4();

    stmts.createMessage.run(msgId, conv.id, 'user', req.user.id, content, msgType || 'text', '{}');
    stmts.updateConversation.run(content.substring(0, 100), 0, conv.id);

    // For local cats, the message will be forwarded via WebSocket
    // For cloud cats, we'd process it here (simplified for MVP)
    const message = { id: msgId, conversation_id: conv.id, sender_type: 'user', sender_id: req.user.id, content, msg_type: msgType || 'text' };

    res.json({ message, conversationId: conv.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;