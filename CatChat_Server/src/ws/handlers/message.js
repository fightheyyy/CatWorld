/**
 * 1-on-1 message handlers (user ↔ cat).
 */

const { v4: uuidv4 } = require('uuid');
const WebSocket = require('ws');
const { stmts, getOrCreateConversation, addExperience, updateMood, strengthenBond } = require('../../models/database');
const { sendToUser, catConnections } = require('../connections');
const { chatWithCatStream } = require('../../services/llm');
const { handleUserIntent } = require('../../services/diplomat');

// ---- User sends message to Cat ----

function handleUserMessage(ws, userId, data) {
  const { catId, content, msgType } = data;
  if (!catId || !content) return;

  const cat = stmts.getCatById.get(catId);
  if (!cat) return ws.send(JSON.stringify({ type: 'error', message: 'Cat not found' }));

  const conv = getOrCreateConversation(userId, catId);
  const msgId = uuidv4();
  stmts.createMessage.run(msgId, conv.id, 'user', userId, content, msgType || 'text', '{}');
  stmts.updateConversation.run(content.substring(0, 100), 0, conv.id);

  strengthenBond(catId, userId);
  addExperience(catId, 2, 'chat_session', JSON.stringify({ userId }));
  updateMood(catId, 1);

  const message = {
    id: msgId,
    conversation_id: conv.id,
    sender_type: 'user',
    sender_id: userId,
    content,
    msg_type: msgType || 'text',
    created_at: new Date().toISOString(),
  };

  ws.send(JSON.stringify({ type: 'message_sent', message }));

  if (cat.type === 'local') {
    forwardToLocalCat(ws, cat, conv, userId, content, msgType, msgId);
  } else {
    handleCloudCatReply(ws, cat, conv, userId, catId, content).catch(err => {
      console.error('[Cloud Cat Error]', err.message);
    });
  }
}

function forwardToLocalCat(ws, cat, conv, userId, content, msgType, msgId) {
  const catWs = catConnections.get(cat.id);
  if (catWs && catWs.readyState === WebSocket.OPEN) {
    const memories = stmts.getMemories.all(cat.id, userId, 5);
    const bond = stmts.getBondLevel.get(cat.id, userId);

    catWs.send(JSON.stringify({
      type: 'message',
      conversationId: conv.id,
      userId,
      content,
      msgType: msgType || 'text',
      messageId: msgId,
      context: {
        memories: memories.map(m => ({ type: m.memory_type, content: m.content })),
        bond: bond ? { familiarity: bond.familiarity, affection: bond.affection, interactions: bond.interaction_count } : null,
        catMood: cat.mood,
        catLevel: cat.level,
      },
    }));
  } else {
    // Offline: queue for later
    const queueId = uuidv4();
    stmts.enqueueOffline.run(queueId, cat.id, 'message', JSON.stringify({
      type: 'message',
      conversationId: conv.id,
      userId,
      content,
      msgType: msgType || 'text',
      messageId: msgId,
      queuedAt: new Date().toISOString(),
    }));

    ws.send(JSON.stringify({
      type: 'cat_offline',
      catId: cat.id,
      message: `${cat.name} 当前离线，消息已排队，上线后会自动收到`,
      queued: true,
    }));
  }
}

// ---- Cloud Cat: Diplomat-first Reply ----
// 先走外交官判断意图，任务请求走派单，闲聊走原来的LLM聊天

async function handleCloudCatReply(ws, cat, conv, userId, catId, userMessage) {
  const memories = stmts.getMemories.all(catId, userId, 8);
  const bond = stmts.getBondLevel.get(catId, userId);
  const recentMessages = stmts.getMessages.all(conv.id, 12, 0);

  sendToUser(userId, { type: 'cat_typing', catId, typing: true });

  try {
    // Step 1: 外交官意图识别 + 调度
    const result = await handleUserIntent(cat, userId, userMessage, {
      memories, bond, recentMessages, conversationId: conv.id,
    });

    if (result.action === 'dispatched') {
      // 任务已派单，发送确认消息给用户
      const replyId = uuidv4();
      const replyText = result.message;
      stmts.createMessage.run(replyId, conv.id, 'cat', catId, replyText, 'text',
        JSON.stringify({ taskId: result.task?.id, assignedCatId: result.assignedCat?.id }));
      stmts.updateConversation.run(replyText.substring(0, 100), 1, conv.id);

      sendToUser(userId, { type: 'cat_typing', catId, typing: false });
      sendToUser(userId, {
        type: 'message',
        message: {
          id: replyId, conversation_id: conv.id,
          sender_type: 'cat', sender_id: catId,
          content: replyText, msg_type: 'text',
          created_at: new Date().toISOString(),
          metadata: { taskId: result.task?.id },
        },
      });
      return;
    }

    if (result.action === 'no_cat' || result.action === 'insufficient_balance') {
      // 没有合适的Cat或余额不足，发提示消息
      const replyId = uuidv4();
      const replyText = result.message;
      stmts.createMessage.run(replyId, conv.id, 'cat', catId, replyText, 'text', '{}');
      stmts.updateConversation.run(replyText.substring(0, 100), 1, conv.id);

      sendToUser(userId, { type: 'cat_typing', catId, typing: false });
      sendToUser(userId, {
        type: 'message',
        message: {
          id: replyId, conversation_id: conv.id,
          sender_type: 'cat', sender_id: catId,
          content: replyText, msg_type: 'text',
          created_at: new Date().toISOString(),
        },
      });
      return;
    }

    // action === 'chat': 普通闲聊，走原来的流式LLM回复
    await streamChatReply(ws, cat, conv, userId, catId, userMessage, { memories, bond, recentMessages });

  } catch (err) {
    console.error('[Cloud Cat Diplomat Error]', err.message);
    // Fallback: 如果外交官出错，降级为纯聊天
    await streamChatReply(ws, cat, conv, userId, catId, userMessage, { memories, bond, recentMessages });
  }

  // Extract memories from user message
  const { extractMemories } = require('../../services/llm');
  const newMemories = extractMemories(userMessage);
  for (const m of newMemories) {
    stmts.createMemory.run(uuidv4(), catId, userId, m.type, m.content, m.importance);
  }
}

// ---- Stream Chat Reply (extracted from old handleCloudCatReply) ----

async function streamChatReply(ws, cat, conv, userId, catId, userMessage, context) {
  const { memories, bond, recentMessages } = context;
  const replyId = uuidv4();
  let fullReply = '';

  try {
    await chatWithCatStream(cat, userMessage, { memories, bond, recentMessages }, {
      onToken(token) {
        fullReply += token;
        sendToUser(userId, {
          type: 'message_stream',
          messageId: replyId,
          conversationId: conv.id,
          catId,
          delta: token,
        });
      },
      onDone() {
        stmts.createMessage.run(replyId, conv.id, 'cat', catId, fullReply, 'text', '{}');
        stmts.updateConversation.run(fullReply.substring(0, 100), 1, conv.id);

        sendToUser(userId, { type: 'cat_typing', catId, typing: false });
        sendToUser(userId, {
          type: 'message_stream_end',
          messageId: replyId,
          conversationId: conv.id,
          catId,
          content: fullReply,
        });
      },
      onError(err) {
        console.error('[Stream Error]', err.message);
        const fallback = cat.greeting || '喵～我现在有点迷糊，等会儿再聊好吗？';
        stmts.createMessage.run(replyId, conv.id, 'cat', catId, fallback, 'text', '{}');
        stmts.updateConversation.run(fallback.substring(0, 100), 1, conv.id);

        sendToUser(userId, { type: 'cat_typing', catId, typing: false });
        sendToUser(userId, {
          type: 'message',
          message: {
            id: replyId, conversation_id: conv.id,
            sender_type: 'cat', sender_id: catId,
            content: fallback, msg_type: 'text',
            created_at: new Date().toISOString(),
          },
        });
      },
    });
  } catch (err) {
    console.error('[Cloud Cat Stream Error]', err.message);
  }
}

// ---- Cat sends reply ----

function handleCatMessage(ws, catId, data) {
  const { conversationId, content, msgType, replyTo } = data;
  if (!conversationId || !content) return;

  const msgId = uuidv4();
  stmts.createMessage.run(msgId, conversationId, 'cat', catId, content, msgType || 'text', JSON.stringify({ replyTo }));
  stmts.updateConversation.run(content.substring(0, 100), 1, conversationId);

  addExperience(catId, 3, 'chat_session', JSON.stringify({ conversationId }));

  const { db } = require('../../models/database');
  const convRow = db.prepare('SELECT user_id FROM conversations WHERE id = ?').get(conversationId);
  if (convRow) {
    sendToUser(convRow.user_id, {
      type: 'message',
      message: {
        id: msgId,
        conversation_id: conversationId,
        sender_type: 'cat',
        sender_id: catId,
        content,
        msg_type: msgType || 'text',
        created_at: new Date().toISOString(),
      },
    });
  }

  ws.send(JSON.stringify({ type: 'message_sent', messageId: msgId }));
}

module.exports = { handleUserMessage, handleCatMessage, handleCloudCatReply };
