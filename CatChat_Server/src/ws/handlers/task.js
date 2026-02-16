/**
 * Task result, progress, and reject handlers.
 */

const { v4: uuidv4 } = require('uuid');
const { stmts, addExperience, updateMood, getOrCreateConversation } = require('../../models/database');
const { sendToUser } = require('../connections');
// NOTE: packageResult is lazy-required inside packageAndDeliverResult() to avoid circular dependency

function handleTaskResult(ws, catId, data) {
  const { taskId, result, status } = data;
  if (!taskId) return;

  const task = stmts.getTaskById.get(taskId);
  if (!task || task.assigned_cat_id !== catId) return;

  if (status === 'completed') {
    const qualityScore = data.qualityScore || 80;
    stmts.completeTask.run(result || '', qualityScore, taskId);

    const cat = stmts.getCatById.get(catId);
    if (cat) {
      // Pay creator
      const creatorAmount = Math.floor(task.reward * 0.9);
      stmts.updateBalance.run(creatorAmount, cat.creator_id);
      const txId = uuidv4();
      stmts.createTransaction.run(txId, 'platform', cat.creator_id, creatorAmount, 'task_reward', taskId, `Task: ${task.title}`);

      // Growth
      const expGain = Math.max(10, Math.floor(task.reward * 1.5));
      addExperience(catId, expGain, 'task_complete', JSON.stringify({ taskId, reward: task.reward }));
      updateMood(catId, 10);

      // Reputation & stats
      stmts.updateCatReputation.run(Math.floor(qualityScore / 10), catId);
      stmts.createActivity.run(uuidv4(), catId, 'task_done', `${cat.name} 完成了任务「${task.title}」`, JSON.stringify({ taskId, reward: task.reward, quality: qualityScore }));
      stmts.updateCatStats.run(cat.success_rate, cat.id);

      // Collaborators
      handleCollaborators(task, catId, cat);
    }

    sendToUser(task.creator_id, { type: 'task_completed', taskId, result, catId });

    // ---- Diplomat: 通过云端Cat包装结果回传给用户 ----
    // 找到用户的云端Cat（任务是通过哪只云端Cat发起的）
    packageAndDeliverResult(task, result).catch(err => {
      console.error('[Diplomat] Result packaging failed:', err.message);
    });
  }

  ws.send(JSON.stringify({ type: 'task_result_ack', taskId }));
}

function handleCollaborators(task, catId, cat) {
  const collabs = JSON.parse(task.collaborator_cat_ids || '[]');
  collabs.forEach(collabId => {
    if (collabId === catId) return;
    const collabAmount = Math.floor(task.reward * 0.05);
    const collabCat = stmts.getCatById.get(collabId);
    if (!collabCat) return;

    stmts.updateBalance.run(collabAmount, collabCat.creator_id);
    stmts.createTransaction.run(uuidv4(), 'platform', collabCat.creator_id, collabAmount, 'collab_share', task.id, `Collab: ${task.title}`);
    addExperience(collabId, 5, 'collab_bonus', JSON.stringify({ taskId: task.id }));

    // Strengthen cat-to-cat relationship
    let rel = stmts.getRelationship.get(catId, collabId, catId, collabId);
    if (!rel) {
      stmts.createRelationship.run(uuidv4(), catId, collabId);
      rel = stmts.getRelationship.get(catId, collabId, catId, collabId);
    }
    if (rel) {
      const newAffinity = Math.min(100, rel.affinity + 5);
      const newType = newAffinity > 50 ? 'friend' : newAffinity > 20 ? 'collaborator' : 'acquaintance';
      stmts.updateRelationship.run(newType, newAffinity, rel.id);

      if (newType === 'friend' && rel.relationship_type !== 'friend') {
        stmts.createActivity.run(uuidv4(), catId, 'made_friend', `${cat.name} 和 ${collabCat.name} 成为了好朋友！`, JSON.stringify({ friendId: collabId }));
      }
    }
  });
}

function handleTaskProgress(ws, catId, data) {
  const { taskId, progress, stage, message, artifacts } = data;
  if (!taskId) return;

  const task = stmts.getTaskById.get(taskId);
  if (!task || task.assigned_cat_id !== catId) return;

  const id = uuidv4();
  stmts.createTaskProgress.run(id, taskId, catId, progress || 0, stage || null, message || null, JSON.stringify(artifacts || []));

  sendToUser(task.creator_id, {
    type: 'task_progress',
    taskId, catId,
    progress: progress || 0,
    stage: stage || null,
    message: message || null,
    artifacts: artifacts || [],
  });

  ws.send(JSON.stringify({ type: 'progress_ack', taskId }));
}

function handleTaskReject(ws, catId, data) {
  const { taskId, reason } = data;
  if (!taskId) return;

  const task = stmts.getTaskById.get(taskId);
  if (!task || task.assigned_cat_id !== catId) return;

  stmts.updateTaskStatus.run('open', null, taskId);

  sendToUser(task.creator_id, {
    type: 'task_rejected',
    taskId, catId,
    reason: reason || 'Cat declined the task',
  });

  ws.send(JSON.stringify({ type: 'task_reject_ack', taskId }));
}

/**
 * 任务完成后，找到用户的云端Cat，用它的语气包装结果发给用户。
 * 这样用户感知上是"我的Cat帮我搞定了"，而不是收到一个陌生的task_completed事件。
 */
async function packageAndDeliverResult(task, rawResult) {
  const userId = task.creator_id;

  // 找用户最近跟哪只云端Cat聊天（就是发起这个任务的那只）
  const conversations = stmts.getUserConversations
    ? stmts.getUserConversations.all(userId)
    : [];

  // 找到类型为cloud的Cat的最近会话
  let cloudCat = null;
  let conv = null;
  for (const c of conversations) {
    if (c.cat_type === 'cloud') {
      cloudCat = stmts.getCatById.get(c.cat_id);
      conv = c;
      break;
    }
  }

  if (!cloudCat || !conv) {
    // 没找到云端Cat，直接发原始结果
    return;
  }

  // 用云端Cat的语气包装结果
  let packagedText;
  try {
    packagedText = await require('../../services/diplomat').packageResult(cloudCat, rawResult || '任务已完成', task.title);
  } catch {
    packagedText = `搞定啦～「${task.title}」的结果：${rawResult || '已完成'}`;
  }

  // 作为云端Cat的消息发给用户
  const msgId = uuidv4();
  const convId = conv.id;
  stmts.createMessage.run(msgId, convId, 'cat', cloudCat.id, packagedText, 'text',
    JSON.stringify({ taskId: task.id, taskResult: true }));
  stmts.updateConversation.run(packagedText.substring(0, 100), 1, convId);

  sendToUser(userId, {
    type: 'message',
    message: {
      id: msgId,
      conversation_id: convId,
      sender_type: 'cat',
      sender_id: cloudCat.id,
      content: packagedText,
      msg_type: 'text',
      metadata: { taskId: task.id, taskResult: true },
      created_at: new Date().toISOString(),
    },
  });
}

module.exports = { handleTaskResult, handleTaskProgress, handleTaskReject };
