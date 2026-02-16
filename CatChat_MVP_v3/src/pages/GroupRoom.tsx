import { useState, useRef, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Send, Plus, Users } from 'lucide-react';
import { api } from '../services/api';
import { chatWs } from '../services/ws';
import type { GroupChat, GroupMember, GroupCat, Message } from '../data/types';
import './GroupRoom.css';

export default function GroupRoom() {
  const { groupId } = useParams();
  const navigate = useNavigate();
  const [group, setGroup] = useState<GroupChat | null>(null);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [cats, setCats] = useState<GroupCat[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [showInfo, setShowInfo] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!groupId) return;

    api.getGroup(groupId).then(data => {
      if (data.group) setGroup(data.group);
      if (data.members) setMembers(data.members);
      if (data.cats) setCats(data.cats);
    }).catch(() => {});

    api.getGroupMessages(groupId).then(data => {
      if (data.messages) {
        setMessages(data.messages.map((m: Record<string, unknown>) => ({
          id: m.id as string,
          sender: m.sender_type as 'user' | 'cat' | 'system',
          content: m.content as string,
          timestamp: new Date(m.created_at as string),
          senderName: m.sender_name as string,
          senderAvatar: m.sender_avatar as string,
          catId: m.sender_type === 'cat' ? m.sender_id as string : undefined,
        })));
      }
    }).catch(() => {});

    // Subscribe to group via WS
    chatWs.joinGroup(groupId);
  }, [groupId]);

  // Listen for group messages
  useEffect(() => {
    const unsub = chatWs.on('group_message', (data) => {
      const msg = data.message as Record<string, unknown>;
      if (!msg || msg.group_id !== groupId) return;
      setMessages(prev => [...prev, {
        id: msg.id as string,
        sender: msg.sender_type as 'user' | 'cat',
        content: msg.content as string,
        timestamp: new Date(),
        senderName: msg.sender_name as string,
        senderAvatar: msg.sender_avatar as string,
        catId: msg.sender_type === 'cat' ? msg.sender_id as string : undefined,
      }]);
    });
    return () => { unsub(); };
  }, [groupId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = () => {
    const text = input.trim();
    if (!text || !groupId) return;

    setInput('');

    if (chatWs.isConnected()) {
      chatWs.sendGroupMessage(groupId, text);
    } else {
      api.sendGroupMessage(groupId, text).catch(() => {});
    }

    // Optimistic add
    setMessages(prev => [...prev, {
      id: `u-${Date.now()}`,
      sender: 'user',
      content: text,
      timestamp: new Date(),
      senderName: '我',
    }]);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (!group) {
    return (
      <div className="group-room">
        <header className="group-room-header">
          <button className="back-btn" onClick={() => navigate(-1)}>
            <ArrowLeft size={22} />
          </button>
          <div><h2>加载中...</h2></div>
        </header>
      </div>
    );
  }

  return (
    <div className="group-room">
      <header className="group-room-header">
        <button className="back-btn" onClick={() => navigate(-1)}>
          <ArrowLeft size={22} />
        </button>
        <div className="group-room-info" onClick={() => setShowInfo(!showInfo)}>
          <h2>{group.name}</h2>
          <span className="group-room-meta">
            {members.length} 人 · {cats.length} 只 Cat
          </span>
        </div>
        <button className="group-info-btn" onClick={() => setShowInfo(!showInfo)}>
          <Users size={20} />
        </button>
      </header>

      {showInfo && (
        <div className="group-info-panel">
          <div className="info-section">
            <h4>成员</h4>
            <div className="info-members">
              {members.map(m => (
                <div key={m.id} className="info-member">
                  <span className="info-member-avatar">{m.avatar}</span>
                  <span>{m.nickname}</span>
                  {m.role === 'owner' && <span className="role-badge">群主</span>}
                </div>
              ))}
            </div>
          </div>
          <div className="info-section">
            <h4>Cat 助手</h4>
            {cats.length > 0 ? (
              <div className="info-members">
                {cats.map(c => (
                  <div key={c.id} className="info-member" onClick={() => navigate(`/cat/${c.cat_id}`)}>
                    <span className="info-member-avatar">{c.avatar}</span>
                    <span>{c.name}</span>
                    <span className={`info-cat-status ${c.online ? 'on' : 'off'}`}>●</span>
                    {c.auto_respond ? <span className="auto-badge">自动</span> : null}
                  </div>
                ))}
              </div>
            ) : (
              <p className="info-empty">还没有 Cat，去广场邀请一只吧</p>
            )}
          </div>
        </div>
      )}

      <div className="group-room-messages">
        {messages.map(msg => (
          <div key={msg.id} className={`group-msg ${msg.sender === 'user' && !msg.catId ? 'self' : ''}`}>
            {msg.sender !== 'user' || msg.catId ? (
              <span className="group-msg-avatar">{msg.senderAvatar || (msg.catId ? '🐱' : '👤')}</span>
            ) : null}
            <div className="group-msg-body">
              {msg.sender !== 'user' || msg.catId ? (
                <span className="group-msg-name">{msg.senderName || '未知'}</span>
              ) : null}
              <div className={`group-msg-bubble ${msg.sender === 'user' && !msg.catId ? 'mine' : ''}`}>
                {msg.content}
              </div>
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
        {messages.length === 0 && (
          <div className="group-empty-msg">
            <span>🏠</span>
            <p>群聊已创建，开始聊天吧</p>
          </div>
        )}
      </div>

      <div className="group-room-input">
        <input
          type="text"
          placeholder={`在 ${group.name} 中发言...`}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        <button className={`send-btn ${input.trim() ? 'active' : ''}`} onClick={handleSend} disabled={!input.trim()}>
          <Send size={18} />
        </button>
      </div>
    </div>
  );
}
