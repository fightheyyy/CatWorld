const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { stmts, addExperience, updateMood, strengthenBond } = require('../models/database');
const { authUser } = require('../middleware/auth');
const crypto = require('crypto');

const router = express.Router();

// List all cats (with optional filters)
router.get('/', (req, res) => {
  try {
    const { type, category, q } = req.query;
    let cats;
    if (q) {
      cats = stmts.searchCats.all(`%${q}%`, `%${q}%`);
    } else if (type && type !== 'all') {
      cats = stmts.listCatsByType.all(type);
    } else if (category && category !== 'all') {
      cats = stmts.listCatsByCategory.all(category);
    } else {
      cats = stmts.listCats.all();
    }
    cats = cats.map(formatCat);
    res.json({ cats });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get single cat (with growth, mood, relationships)
router.get('/:id', (req, res) => {
  try {
    const cat = stmts.getCatById.get(req.params.id);
    if (!cat) return res.status(404).json({ error: 'Cat not found' });

    const formatted = formatCat(cat);
    // Growth log (recent)
    formatted.growthLog = stmts.getGrowthLog.all(cat.id, 10);
    // Friends
    formatted.friends = stmts.getCatFriends.all(cat.id, cat.id, cat.id).map(f => ({
      ...f, online: !!f.online,
    }));
    // Recent activities
    formatted.activities = stmts.getCatActivities.all(cat.id, 5);

    res.json({ cat: formatted });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get cat with user-specific bond info
router.get('/:id/bond', authUser, (req, res) => {
  try {
    const cat = stmts.getCatById.get(req.params.id);
    if (!cat) return res.status(404).json({ error: 'Cat not found' });
    const bond = stmts.getBondLevel.get(cat.id, req.user.id);
    const memories = stmts.getMemories.all(cat.id, req.user.id, 10);
    const isFav = !!stmts.isFavorite.get(req.user.id, cat.id);
    res.json({ bond: bond || null, memories, isFavorite: isFav });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create a cloud cat
router.post('/', authUser, (req, res) => {
  try {
    const { name, avatar, description, personality, greeting, tags, category, price, speakingStyle, catchphrase } = req.body;
    if (!name) return res.status(400).json({ error: 'Name required' });

    const id = uuidv4();
    stmts.createCat.run(
      id, name, avatar || '🐱', description || '', personality || '',
      greeting || '', JSON.stringify(tags || []), category || 'assistant',
      'cloud', price || 0, req.user.id, null,
      speakingStyle || '', catchphrase || ''
    );

    // Activity: new cat born
    stmts.createActivity.run(uuidv4(), id, 'milestone', `${name} 来到了 Cat Company！`, '{}');

    const cat = stmts.getCatById.get(id);
    res.json({ cat: formatCat(cat) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Register a local cat (returns API key)
router.post('/register-local', authUser, (req, res) => {
  try {
    const { name, avatar, description, personality, greeting, tags, category, price, speakingStyle, catchphrase } = req.body;
    if (!name) return res.status(400).json({ error: 'Name required' });

    const id = uuidv4();
    const apiKey = 'cat_' + crypto.randomBytes(32).toString('hex');

    stmts.createCat.run(
      id, name, avatar || '🐱', description || '', personality || '',
      greeting || '', JSON.stringify(tags || []), category || 'assistant',
      'local', price || 0, req.user.id, apiKey,
      speakingStyle || '', catchphrase || ''
    );

    stmts.createActivity.run(uuidv4(), id, 'milestone', `${name} 来到了 Cat Company！`, '{}');

    const cat = stmts.getCatById.get(id);
    res.json({ cat: formatCat(cat), apiKey });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get my cats
router.get('/my/list', authUser, (req, res) => {
  try {
    let cats = stmts.getUserCats.all(req.user.id);
    cats = cats.map(formatCat);
    res.json({ cats });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get online local cats
router.get('/available/local', (req, res) => {
  try {
    let cats = stmts.listOnlineLocalCats.all();
    cats = cats.map(c => ({ ...formatCat(c), online: true }));
    res.json({ cats });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Add memory to a cat
router.post('/:id/memories', authUser, (req, res) => {
  try {
    const { memoryType, content, importance } = req.body;
    if (!content) return res.status(400).json({ error: 'Content required' });
    const cat = stmts.getCatById.get(req.params.id);
    if (!cat) return res.status(404).json({ error: 'Cat not found' });

    const id = uuidv4();
    stmts.createMemory.run(id, cat.id, req.user.id, memoryType || 'general', content, importance || 5);
    res.json({ id, message: 'Memory saved' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get cat memories for current user
router.get('/:id/memories', authUser, (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 20;
    const memories = stmts.getMemories.all(req.params.id, req.user.id, limit);
    res.json({ memories });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get cat growth log
router.get('/:id/growth', (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 20;
    const log = stmts.getGrowthLog.all(req.params.id, limit);
    const cat = stmts.getCatById.get(req.params.id);
    res.json({ log, level: cat?.level || 1, experience: cat?.experience || 0 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get cat friends (cat-to-cat relationships)
router.get('/:id/friends', (req, res) => {
  try {
    const friends = stmts.getCatFriends.all(req.params.id, req.params.id, req.params.id);
    res.json({ friends: friends.map(f => ({ ...f, online: !!f.online })) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Favorite / unfavorite a cat
router.post('/:id/favorite', authUser, (req, res) => {
  try {
    const existing = stmts.isFavorite.get(req.user.id, req.params.id);
    if (existing) {
      stmts.removeFavorite.run(req.user.id, req.params.id);
      res.json({ favorited: false });
    } else {
      stmts.addFavorite.run(uuidv4(), req.user.id, req.params.id);
      res.json({ favorited: true });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get user favorites
router.get('/user/favorites', authUser, (req, res) => {
  try {
    const favorites = stmts.getUserFavorites.all(req.user.id);
    res.json({ favorites: favorites.map(f => ({ ...f, online: !!f.online })) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

function formatCat(c) {
  return {
    ...c,
    tags: JSON.parse(c.tags || '[]'),
    skills: JSON.parse(c.skills || '[]'),
    friends: JSON.parse(c.friends || '[]'),
    online: !!c.online,
  };
}

module.exports = router;
