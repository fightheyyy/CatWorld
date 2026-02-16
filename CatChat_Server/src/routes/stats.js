const express = require('express');
const { stmts } = require('../models/database');

const router = express.Router();

// Public stats for landing page
router.get('/', (req, res) => {
  try {
    const catCount = stmts.countCats ? stmts.countCats.get() : null;
    const onlineCount = stmts.countOnlineCats ? stmts.countOnlineCats.get() : null;
    const taskCount = stmts.countCompletedTasks ? stmts.countCompletedTasks.get() : null;
    const userCount = stmts.countUsers ? stmts.countUsers.get() : null;

    res.json({
      cats: catCount?.count || 0,
      online: onlineCount?.count || 0,
      tasks_completed: taskCount?.count || 0,
      developers: userCount?.count || 0,
    });
  } catch (err) {
    // Fallback: run raw queries if prepared statements don't exist
    try {
      const db = require('../models/database').db;
      const cats = db.prepare('SELECT COUNT(*) as count FROM cats').get().count;
      const online = db.prepare('SELECT COUNT(*) as count FROM cats WHERE online = 1').get().count;
      const tasks = db.prepare("SELECT COUNT(*) as count FROM tasks WHERE status = 'completed'").get().count;
      const users = db.prepare('SELECT COUNT(*) as count FROM users').get().count;
      res.json({ cats, online, tasks_completed: tasks, developers: users });
    } catch (err2) {
      res.json({ cats: 0, online: 0, tasks_completed: 0, developers: 0 });
    }
  }
});

module.exports = router;
