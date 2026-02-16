/**
 * Group chat message handler.
 */

const { v4: uuidv4 } = require('uuid');
const WebSocket = require('ws');
const { stmts } = require('../../models/database');
const { catConnections, groupSubscriptions, addGroupSubscriber } = require('../connections');

function handleGroupMessage(ws, senderId, senderType, data) {
  const { groupId, content, msgType, replyTo } = data;
  if (!groupId || !content) return;

  const msgId = uuidv4();
  stmts.createGroupMessage.run(msgId, groupId, senderType, senderId, content, msgType || 'text', replyTo || null, '{}');

  const senderInfo = senderType === 'user'
    ? stmts.getUserById.get(senderId)
    : stmts.getCatById.get(senderId);

  const message = {
    id: msgId,
    group_id: groupId,
    sender_type: senderType,
    sender_id: senderId,
    sender_name: senderInfo?.nickname || senderInfo?.name || 'Unknown',
    sender_avatar: senderInfo?.avatar || '❓',
    content,
    msg_type: msgType || 'text',
    reply_to: replyTo,
    created_at: new Date().toISOString(),
  };

  // Broadcast to all group subscribers
  const subs = groupSubscriptions.get(groupId);
  if (subs) {
    const msg = JSON.stringify({ type: 'group_message', message });
    subs.forEach(sub => {
      if (sub.ws !== ws && sub.ws.readyState === WebSocket.OPEN) {
        sub.ws.send(msg);
      }
    });
  }

  // Auto-respond cats
  if (senderType === 'user') {
    const groupCats = stmts.getGroupCats.all(groupId);
    groupCats.forEach(gc => {
      if (!gc.auto_respond) return;
      const keywords = JSON.parse(gc.trigger_keywords || '[]');
      const shouldRespond = keywords.length === 0 || keywords.some(kw => content.includes(kw));
      if (shouldRespond) {
        const catWs = catConnections.get(gc.cat_id);
        if (catWs && catWs.readyState === WebSocket.OPEN) {
          catWs.send(JSON.stringify({
            type: 'group_message',
            groupId,
            senderId,
            senderType,
            content,
            messageId: msgId,
          }));
        }
      }
    });
  }

  ws.send(JSON.stringify({ type: 'group_message_sent', message }));
}

function handleJoinGroup(ws, connId, connType, data) {
  const gid = data.groupId;
  if (!gid) return;
  addGroupSubscriber(gid, {
    ws,
    userId: connType === 'user' ? connId : null,
    catId: connType === 'cat' ? connId : null,
  });
  ws.send(JSON.stringify({ type: 'joined_group', groupId: gid }));
}

module.exports = { handleGroupMessage, handleJoinGroup };
