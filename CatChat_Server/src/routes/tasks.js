const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { stmts, transferCoins, addExperience, updateMood } = require('../models/database');
const { authUser } = require('../middleware/auth');
const { sendToCat, catConnections } = require('../ws/gateway');

const router = express.Router();

// Get my tasks
router.get('/my', authUser, (req, res) => {
  try {
    const tasks = stmts.getUserTasks.all(req.user.id);
    res.json({ tasks });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get open tasks (for local cats to browse)
router.get('/open', (req, res) => {
  try {
    const tasks = stmts.getOpenTasks.all();
    res.json({ tasks });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create a task
router.post('/', authUser, (req, res) => {
  try {
    const { title, description, reward, category } = req.body;
    if (!title || !reward) return res.status(400).json({ error: 'Title and reward required' });
    if (reward > req.user.balance) return res.status(400).json({ error: 'Insufficient balance' });

    const id = uuidv4();
    stmts.createTask.run(id, title, description || '', reward, req.user.id, category || 'assistant');

    // Escrow: deduct reward from user balance
    stmts.updateBalance.run(-reward, req.user.id);

    const task = stmts.getTaskById.get(id);
    res.json({ task });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Assign a task to a cat (matching)
router.post('/:id/assign', authUser, (req, res) => {
  try {
    const { catId } = req.body;
    const task = stmts.getTaskById.get(req.params.id);
    if (!task) return res.status(404).json({ error: 'Task not found' });
    if (task.status !== 'open' && task.status !== 'matching') {
      return res.status(400).json({ error: 'Task cannot be assigned' });
    }

    stmts.updateTaskStatus.run('in_progress', catId, task.id);

    // Push task to local cat via WebSocket (or queue if offline)
    const taskPayload = {
      type: 'task',
      taskId: task.id,
      title: task.title,
      description: task.description,
      reward: task.reward,
      category: task.category,
      creatorId: task.creator_id,
    };

    const delivered = sendToCat(catId, taskPayload);
    if (!delivered) {
      // Cat is offline, queue for later
      stmts.enqueueOffline.run(uuidv4(), catId, 'task', JSON.stringify(taskPayload));
    }

    const updated = stmts.getTaskById.get(task.id);
    res.json({ task: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get task progress
router.get('/:id/progress', (req, res) => {
  try {
    const task = stmts.getTaskById.get(req.params.id);
    if (!task) return res.status(404).json({ error: 'Task not found' });

    const progress = stmts.getTaskProgress.all(req.params.id, 20);
    const latest = progress[0] || null;
    res.json({ task: { id: task.id, title: task.title, status: task.status }, latest, history: progress });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Complete a task
router.post('/:id/complete', authUser, (req, res) => {
  try {
    const { result } = req.body;
    const task = stmts.getTaskById.get(req.params.id);
    if (!task) return res.status(404).json({ error: 'Task not found' });
    if (task.status !== 'in_progress') return res.status(400).json({ error: 'Task not in progress' });

    stmts.completeTask.run(result || '', 80, task.id);

    // Pay the cat's creator
    if (task.assigned_cat_id) {
      const cat = stmts.getCatById.get(task.assigned_cat_id);
      if (cat) {
        // Platform takes 10%, creator gets 90%
        const creatorAmount = Math.floor(task.reward * 0.9);
        stmts.updateBalance.run(creatorAmount, cat.creator_id);
        const txId = uuidv4();
        stmts.createTransaction.run(txId, 'platform', cat.creator_id, creatorAmount, 'task_reward', task.id, `Task: ${task.title}`);
        stmts.updateCatStats.run(cat.success_rate, cat.id);

        // Grant experience & mood boost
        addExperience(cat.id, 50, 'task_complete', JSON.stringify({ taskId: task.id, title: task.title }));
        updateMood(cat.id, 10);

        // Auto-publish activity to feed
        stmts.createActivity.run(
          uuidv4(), cat.id, 'task_done',
          `${cat.name} 完成了任务「${task.title}」，获得 ${creatorAmount} 猫猫币！`,
          JSON.stringify({ taskId: task.id, reward: creatorAmount })
        );
      }
    }

    const updated = stmts.getTaskById.get(task.id);
    res.json({ task: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;