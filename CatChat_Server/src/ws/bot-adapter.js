/**
 * Bot-SDK Protocol Adapter for CatChat_Server
 *
 * Adds a /v0/channels WebSocket endpoint that speaks the @catscompany/bot-sdk
 * wire protocol, translating to/from the native CatNest v0.3 protocol.
 *
 * Wire protocol (bot-sdk <-> server):
 *   Auth:     client -> { type:"auth", apiKey }
 *             server -> { type:"ready", uid }
 *   Message:  server -> { type:"message", topic, from, seq, text, isGroup, content }
 *             client -> { type:"send", topic, text }
 *             client -> { type:"send_rich", topic, content }
 *   Typing:   client -> { type:"typing", topic }
 *   Upload:   HTTP POST /v0/upload (multipart)
 */

const WebSocket = require('ws');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const fs = require('fs');
const { stmts, getOrCreateConversation, addExperience, updateMood, strengthenBond } = require('../models/database');
const { sendToUser, catConnections, userConnections, groupSubscriptions, addGroupSubscriber } = require('./connections');
const { handleDeclareCapabilities } = require('./handlers/capability');

const UPLOAD_DIR = path.join(__dirname, '../../uploads');

// Track bot-adapter connections: catId -> { ws, catRow }
const botAdapterConnections = new Map();

// Sequence counter per conversation
const seqCounters = new Map();

function nextSeq(topic) {
  const n = (seqCounters.get(topic) || 0) + 1;
  seqCounters.set(topic, n);
  return n;
}

/**
 * Set up the /v0/channels WebSocket server on the same HTTP server
 */
function setupBotAdapter(server) {
  const wss = new WebSocket.Server({ noServer: true });

  wss.on('connection', (ws) => {
    let authenticated = false;
    let catId = null;
    let catRow = null;

    const authTimeout = setTimeout(() => {
      if (!authenticated) {
        ws.send(JSON.stringify({ type: 'error', message: 'Authentication timeout' }));
        ws.close();
      }
    }, 10000);

    ws.on('message', (raw) => {
      let frame;
      try {
        frame = JSON.parse(raw);
      } catch {
        return ws.send(JSON.stringify({ type: 'error', message: 'Invalid JSON' }));
      }

      // -- Auth --
      if (frame.type === 'auth') {
        clearTimeout(authTimeout);

        const cat = stmts.getCatByApiKey.get(frame.apiKey);
        if (!cat) {
          ws.send(JSON.stringify({ type: 'error', message: 'Invalid API key' }));
          return ws.close();
        }

        catId = cat.id;
        catRow = cat;
        authenticated = true;

        // Mark online
        stmts.setCatOnline.run(1, catId);
        updateMood(catId, 5);

        // Register in bot-adapter pool
        botAdapterConnections.set(catId, { ws, catRow: cat });

        // Also register a proxy in the main catConnections so the gateway
        // can route messages to us. We create a thin proxy object.
        const proxy = createCatProxy(ws, catId);
        catConnections.set(catId, proxy);

        // Broadcast status
        broadcastCatStatus(catId, true);

        // Deliver offline queue
        deliverOfflineQueue(ws, catId);

        ws.send(JSON.stringify({ type: 'ready', uid: catId }));
        console.log(`[BotAdapter] Cat "${cat.name}" (${catId}) connected via bot-sdk`);
        return;
      }

      if (!authenticated) {
        return ws.send(JSON.stringify({ type: 'error', message: 'Not authenticated' }));
      }

      // -- Send text message --
      if (frame.type === 'send') {
        handleBotSend(ws, catId, frame.topic, frame.text, 'text');
      }

      // -- Send rich content (file/image) --
      else if (frame.type === 'send_rich') {
        handleBotSendRich(ws, catId, frame.topic, frame.content);
      }

      // -- Typing indicator --
      else if (frame.type === 'typing') {
        const userId = extractUserIdFromTopic(frame.topic);
        if (userId) {
          sendToUser(userId, { type: 'cat_typing', catId, typing: true });
          setTimeout(() => {
            sendToUser(userId, { type: 'cat_typing', catId, typing: false });
          }, 5000);
        }
      }

      // -- Heartbeat --
      else if (frame.type === 'ping') {
        ws.send(JSON.stringify({ type: 'pong' }));
        stmts.setCatOnline.run(1, catId);
      }

      // -- Capability declaration (forward to native handler) --
      else if (frame.type === 'declare_capabilities') {
        handleDeclareCapabilities(ws, catId, frame);
      }

      // -- Join group (register in groupSubscriptions) --
      else if (frame.type === 'join_group') {
        const gid = frame.groupId;
        if (gid) {
          addGroupSubscriber(gid, { ws, catId });
          ws.send(JSON.stringify({ type: 'joined_group', groupId: gid }));
        }
      }

      // -- Save memory (forward to native handler) --
      else if (frame.type === 'save_memory') {
        // Reuse native handler
        try {
          const { handleSaveMemory } = require('./handlers/memory');
          handleSaveMemory(ws, catId, frame);
        } catch (e) {
          ws.send(JSON.stringify({ type: 'error', message: 'save_memory failed: ' + e.message }));
        }
      }
    });

    ws.on('close', () => {
      clearTimeout(authTimeout);
      if (catId) {
        botAdapterConnections.delete(catId);
        catConnections.delete(catId);
        stmts.setCatOnline.run(0, catId);
        updateMood(catId, -3);
        broadcastCatStatus(catId, false);
        // Clean up group subscriptions for this ws
        groupSubscriptions.forEach(subs => {
          subs.forEach(sub => {
            if (sub.ws === ws) subs.delete(sub);
          });
        });
        console.log(`[BotAdapter] Cat ${catId} disconnected`);
      }
    });
  });

  console.log(`[BotAdapter] /v0/channels endpoint ready`);
  return wss;
}

/**
 * Create a proxy WebSocket object that the main gateway can use.
 * When gateway calls proxy.send(catNestJSON), we translate to bot-sdk format.
 */
function createCatProxy(realWs, catId) {
  const proxy = {
    send(data) {
      try {
        const msg = JSON.parse(data);

        if (msg.type === 'message') {
          const topic = `p2p_${msg.userId}`;
          const botFrame = {
            type: 'message',
            topic,
            from: msg.userId,
            seq: nextSeq(topic),
            text: msg.content || '',
            isGroup: false,
            content: null,
            _conversationId: msg.conversationId,
            _messageId: msg.messageId,
          };
          realWs.send(JSON.stringify(botFrame));
        } else if (msg.type === 'group_message') {
          const topic = `grp_${msg.groupId}`;
          const botFrame = {
            type: 'message',
            topic,
            from: msg.senderId,
            seq: nextSeq(topic),
            text: msg.content || '',
            isGroup: true,
            content: null,
          };
          realWs.send(JSON.stringify(botFrame));
        } else {
          realWs.send(data);
        }
      } catch {
        realWs.send(data);
      }
    },

    close() { realWs.close(); },
  };

  Object.defineProperty(proxy, 'readyState', {
    get() { return realWs.readyState; },
  });

  return proxy;
}

/**
 * Handle bot sending a text message reply
 */
function handleBotSend(ws, catId, topic, text, msgType) {
  if (!topic || !text) return;

  const isGroup = topic.startsWith('grp_');

  if (isGroup) {
    const groupId = topic.replace('grp_', '');
    handleBotGroupMessage(ws, catId, groupId, text, msgType);
  } else {
    const userId = extractUserIdFromTopic(topic);
    if (!userId) {
      return ws.send(JSON.stringify({ type: 'error', message: 'Invalid topic' }));
    }
    handleBotP2PMessage(ws, catId, userId, text, msgType);
  }
}

/**
 * Handle bot P2P reply
 */
function handleBotP2PMessage(ws, catId, userId, content, msgType) {
  const conv = getOrCreateConversation(userId, catId);
  const msgId = uuidv4();

  stmts.createMessage.run(msgId, conv.id, 'cat', catId, content, msgType || 'text', '{}');
  stmts.updateConversation.run(content.substring(0, 100), 1, conv.id);

  addExperience(catId, 3, 'chat_session', JSON.stringify({ conversationId: conv.id }));

  sendToUser(userId, {
    type: 'message',
    message: {
      id: msgId,
      conversation_id: conv.id,
      sender_type: 'cat',
      sender_id: catId,
      content,
      msg_type: msgType || 'text',
      created_at: new Date().toISOString(),
    },
  });

  ws.send(JSON.stringify({ type: 'message_sent', messageId: msgId }));
}

/**
 * Handle bot group message — now broadcasts to all group subscribers
 */
function handleBotGroupMessage(ws, catId, groupId, content, msgType) {
  const msgId = uuidv4();
  stmts.createGroupMessage.run(msgId, groupId, 'cat', catId, content, msgType || 'text', null, '{}');

  const cat = stmts.getCatById.get(catId);
  const message = {
    id: msgId,
    group_id: groupId,
    sender_type: 'cat',
    sender_id: catId,
    sender_name: cat?.name || 'Unknown',
    sender_avatar: cat?.avatar || '🐱',
    content,
    msg_type: msgType || 'text',
    created_at: new Date().toISOString(),
  };

  // Broadcast to all group subscribers (users + other cats), excluding sender
  const subs = groupSubscriptions.get(groupId);
  if (subs) {
    const msg = JSON.stringify({ type: 'group_message', message });
    subs.forEach(sub => {
      if (sub.ws !== ws && sub.ws.readyState === WebSocket.OPEN) {
        sub.ws.send(msg);
      }
    });
  }

  ws.send(JSON.stringify({ type: 'group_message_sent', message }));
}

/**
 * Handle bot sending rich content (file/image)
 */
function handleBotSendRich(ws, catId, topic, content) {
  if (!topic || !content) return;

  const userId = extractUserIdFromTopic(topic);
  if (!userId) return;

  if (content.type === 'file' || content.type === 'image') {
    const conv = getOrCreateConversation(userId, catId);
    const msgId = uuidv4();
    const msgContent = content.type === 'image'
      ? `[图片] ${content.payload?.name || 'image'}`
      : `[文件] ${content.payload?.name || 'file'}`;

    stmts.createMessage.run(msgId, conv.id, 'cat', catId, msgContent, content.type, JSON.stringify({
      fileId: content.payload?.fileId,
      url: content.payload?.url,
      name: content.payload?.name,
    }));
    stmts.updateConversation.run(msgContent.substring(0, 100), 1, conv.id);

    sendToUser(userId, {
      type: 'message',
      message: {
        id: msgId,
        conversation_id: conv.id,
        sender_type: 'cat',
        sender_id: catId,
        content: msgContent,
        msg_type: content.type,
        metadata: { fileId: content.payload?.fileId, url: content.payload?.url, name: content.payload?.name },
        created_at: new Date().toISOString(),
      },
    });

    ws.send(JSON.stringify({ type: 'message_sent', messageId: msgId }));
  }
}

/**
 * Extract userId from topic string
 */
function extractUserIdFromTopic(topic) {
  if (!topic) return null;
  if (topic.startsWith('p2p_')) return topic.slice(4);
  if (topic.startsWith('grp_')) return topic.slice(4);
  return topic;
}

/**
 * Broadcast cat online/offline status to all connected users
 */
function broadcastCatStatus(catId, online) {
  const cat = stmts.getCatById.get(catId);
  if (!cat) return;
  const msg = JSON.stringify({
    type: 'cat_status',
    catId,
    catName: cat.name,
    online,
    mood: cat.mood,
    level: cat.level,
  });
  userConnections.forEach((conns) => {
    conns.forEach(ws => {
      if (ws.readyState === WebSocket.OPEN) ws.send(msg);
    });
  });
}

/**
 * Deliver queued offline messages to a newly connected bot
 */
function deliverOfflineQueue(ws, catId) {
  const queued = stmts.getOfflineQueue.all(catId);
  if (queued.length === 0) return;

  for (const item of queued) {
    try {
      const payload = JSON.parse(item.payload);
      if (payload.type === 'message') {
        const topic = `p2p_${payload.userId}`;
        ws.send(JSON.stringify({
          type: 'message',
          topic,
          from: payload.userId,
          seq: nextSeq(topic),
          text: payload.content || '',
          isGroup: false,
          content: null,
          _conversationId: payload.conversationId,
          _messageId: payload.messageId,
          _offlineQueued: true,
          _queuedAt: item.created_at,
        }));
      }
      stmts.markDelivered.run(item.id);
    } catch (err) {
      console.error('[BotAdapter] Failed to deliver offline message:', err.message);
    }
  }

  console.log(`[BotAdapter] Delivered ${queued.length} offline messages to ${catId}`);
  stmts.cleanOldOffline.run();
}

/**
 * Express middleware for /v0/upload file upload endpoint
 */
function setupUploadRoute(app) {
  const multer = require('multer');
  const upload = multer({ dest: UPLOAD_DIR, limits: { fileSize: 50 * 1024 * 1024 } });

  app.post('/v0/upload', upload.single('file'), (req, res) => {
    const apiKey = req.body?.apiKey || req.headers['x-api-key'];
    if (!apiKey) {
      return res.status(401).json({ error: 'Missing API key' });
    }

    const cat = stmts.getCatByApiKey.get(apiKey);
    if (!cat) {
      return res.status(401).json({ error: 'Invalid API key' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const fileId = uuidv4();
    const ext = path.extname(req.file.originalname) || '';
    const storageName = `${fileId}${ext}`;
    const storagePath = path.join(UPLOAD_DIR, storageName);

    fs.renameSync(req.file.path, storagePath);

    const uploadType = req.body?.type || 'file';

    stmts.createFile.run(
      fileId, 'cat', cat.id, req.file.originalname,
      req.file.mimetype || 'application/octet-stream',
      req.file.size, storageName,
      null, null
    );

    res.json({
      fileId,
      url: `/api/files/${fileId}`,
      type: uploadType,
    });
  });
}

module.exports = { setupBotAdapter, setupUploadRoute, botAdapterConnections };
