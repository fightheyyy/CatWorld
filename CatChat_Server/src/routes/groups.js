const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { stmts } = require('../models/database');
const { authUser } = require('../middleware/auth');

const router = express.Router();

// Create a group chat
router.post('/', authUser, (req, res) => {
  try {
    const { name, avatar, description, type, isPublic } = req.body;
    if (!name) return res.status(400).json({ error: 'Name required' });

    const id = uuidv4();
    stmts.createGroup.run(id, name, avatar || '🏠', description || '', req.user.id, type || 'project', isPublic ? 1 : 0);
    // Add creator as owner
    stmts.addGroupMember.run(uuidv4(), id, req.user.id, 'owner');

    const group = stmts.getGroupById.get(id);
    res.json({ group });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get my groups
router.get('/my', authUser, (req, res) => {
  try {
    const groups = stmts.getUserGroups.all(req.user.id);
    // Attach member/cat counts
    const result = groups.map(g => {
      const members = stmts.getGroupMembers.all(g.id);
      const cats = stmts.getGroupCats.all(g.id);
      return { ...g, memberCount: members.length, catCount: cats.length };
    });
    res.json({ groups: result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get public groups
router.get('/public', (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 20;
    const groups = stmts.getPublicGroups.all(limit);
    const result = groups.map(g => {
      const members = stmts.getGroupMembers.all(g.id);
      const cats = stmts.getGroupCats.all(g.id);
      return { ...g, memberCount: members.length, catCount: cats.length };
    });
    res.json({ groups: result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get group detail
router.get('/:id', authUser, (req, res) => {
  try {
    const group = stmts.getGroupById.get(req.params.id);
    if (!group) return res.status(404).json({ error: 'Group not found' });
    const members = stmts.getGroupMembers.all(group.id);
    const cats = stmts.getGroupCats.all(group.id).map(c => ({ ...c, online: !!c.online }));
    res.json({ group, members, cats });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Join a group
router.post('/:id/join', authUser, (req, res) => {
  try {
    const group = stmts.getGroupById.get(req.params.id);
    if (!group) return res.status(404).json({ error: 'Group not found' });
    stmts.addGroupMember.run(uuidv4(), group.id, req.user.id, 'member');
    res.json({ message: 'Joined' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Leave a group
router.post('/:id/leave', authUser, (req, res) => {
  try {
    stmts.removeGroupMember.run(req.params.id, req.user.id);
    res.json({ message: 'Left' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Add a cat to group
router.post('/:id/cats', authUser, (req, res) => {
  try {
    const { catId, role, autoRespond, triggerKeywords } = req.body;
    if (!catId) return res.status(400).json({ error: 'catId required' });
    const cat = stmts.getCatById.get(catId);
    if (!cat) return res.status(404).json({ error: 'Cat not found' });

    stmts.addGroupCat.run(uuidv4(), req.params.id, catId, role || 'helper', autoRespond ? 1 : 0, JSON.stringify(triggerKeywords || []));

    // Activity
    stmts.createActivity.run(uuidv4(), catId, 'joined_group', `${cat.name} 加入了群聊`, JSON.stringify({ groupId: req.params.id }));

    res.json({ message: 'Cat added' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Remove a cat from group
router.post('/:id/cats/remove', authUser, (req, res) => {
  try {
    const { catId } = req.body;
    stmts.removeGroupCat.run(req.params.id, catId);
    res.json({ message: 'Cat removed' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get group messages
router.get('/:id/messages', authUser, (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const offset = parseInt(req.query.offset) || 0;
    const messages = stmts.getGroupMessages.all(req.params.id, limit, offset);
    res.json({ messages });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Send message to group (REST fallback, WS preferred)
router.post('/:id/messages', authUser, (req, res) => {
  try {
    const { content, msgType, replyTo } = req.body;
    if (!content) return res.status(400).json({ error: 'Content required' });

    const msgId = uuidv4();
    stmts.createGroupMessage.run(msgId, req.params.id, 'user', req.user.id, content, msgType || 'text', replyTo || null, '{}');
    res.json({ message: { id: msgId, group_id: req.params.id, sender_type: 'user', sender_id: req.user.id, content, msg_type: msgType || 'text' } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
