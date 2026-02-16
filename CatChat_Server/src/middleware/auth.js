const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../config');
const { stmts } = require('../models/database');

// Authenticate user via JWT
function authUser(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'No token provided' });

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = stmts.getUserById.get(decoded.userId);
    if (!user) return res.status(401).json({ error: 'User not found' });
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

// Authenticate local Cat via API Key
function authCat(req, res, next) {
  const apiKey = req.headers['x-cat-api-key'];
  if (!apiKey) return res.status(401).json({ error: 'No API key provided' });

  const cat = stmts.getCatByApiKey.get(apiKey);
  if (!cat) return res.status(401).json({ error: 'Invalid API key' });
  req.cat = cat;
  next();
}

module.exports = { authUser, authCat };