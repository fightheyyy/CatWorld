import { useState, useRef, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Send } from 'lucide-react';
import { api } from '../services/api';
import { chatWs } from '../services/ws';
import { MOOD_EMOJI } from '../data/types';
import type { Cat, Message } from '../data/types';
import './ChatRoom.css';

function formatMsgTime(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  if (diff < 60000) return '刚刚';
  const h = date.getHours().toString().padStart(2, '0');
  const m = date.getMinutes().toString().padStart(2, '0');
  if (diff < 86400000 && now.getDate() === date.getDate()) return `${h}:${m}`;
  if (diff < 172800000) return `昨天 ${h}:${m}`;
  return `${date.getMonth() + 1}/${date.getDate()} ${h}:${m}`;
}

function shouldShowTime(curr: Message, prev?: Message): boolean {
  if (!prev) return true;
  return curr.timestamp.getTime() - prev.timestamp.getTime() > 300000; // 5 min gap
}

export default function ChatRoom() {
  const { catId } = useParams();
  const navigate = useNavigate();
  const [cat, setCat] = useState<Cat | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [isTyping, setIsTyping] = useState(false);

  useEffect(() => {
    if (!catId) return;

    api.getCat(catId).then(data => {
      if (data.cat) setCat(data.cat);
    }).catch(() => {});

    api.getMessages(catId).then(data => {
      if (data.messages?.length > 0) {
        setMessages(data.messages.map((m: Record<string, unknown>) => ({
          id: m.id as string,
          sender: m.sender_type as 'user' | 'cat',
          content: m.content as string,
          timestamp: new Date(m.created_at as string),
          catId: m.sender_type === 'cat' ? m.sender_id as string : undefined,
          msgType: m.msg_type as string,
          taskData: m.metadata ? (() => { try { return JSON.parse(m.metadata as string); } catch { return undefined; } })() : undefined,
        })));
      }
    }).catch(() => {});
  }, [catId]);

  // Show greeting if no messages and cat loaded
  useEffect(() => {
    if (cat && messages.length === 0 && cat.greeting) {
      setMessages([{
        id: 'greeting',
        sender: 'cat',
        content: cat.greeting,
        timestamp: new Date(),
        catId: cat.id,
      }]);
    }
  }, [cat, messages.length]);

  // Listen for incoming WebSocket messages
  useEffect(() => {
    const unsub = chatWs.on('message', (data) => {
      const msg = data.message as Record<string, unknown>;
      if (!msg) return;
      const senderId = msg.sender_id as string;
      const senderType = msg.sender_type as string;
      if (senderType === 'cat' && senderId === catId) {
        setIsTyping(false);
        setMessages(prev => [...prev, {
          id: msg.id as string,
          sender: 'cat',
          content: msg.content as string,
          timestamp: new Date(),
          catId: senderId,
        }]);
      }
    });

    const unsubStatus = chatWs.on('cat_status', (data) => {
      if (data.catId === catId) {
        setCat(prev => prev ? { ...prev, online: !!data.online, mood: (data.mood as string) || prev.mood } : prev);
      }
    });

    const unsubTyping = chatWs.on('cat_typing', (data) => {
      if (data.catId === catId) {
        setIsTyping(!!data.typing);
      }
    });

    return () => { unsub(); unsubStatus(); unsubTyping(); };
  }, [catId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  if (!cat) {
    return (
      <div className="chatroom">
        <header className="chatroom-header">
          <button className="back-btn" onClick={() => navigate(-1)}>
            <ArrowLeft size={22} />
          </button>
          <div className="chatroom-cat-info">
            <div className="chatroom-avatar-wrap">
              <span className="chatroom-avatar">🐱</span>
            </div>
            <div>
              <h2 className="chatroom-name">加载中...</h2>
            </div>
          </div>
        </header>
        <div className="chatroom-messages" />
      </div>
    );
  }

  const mood = cat.mood || 'neutral';

  const handleSend = () => {
    const text = input.trim();
    if (!text) return;

    const userMsg: Message = {
      id: `u-${Date.now()}`,
      sender: 'user',
      content: text,
      timestamp: new Date(),
    };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    if (chatWs.isConnected()) {
      chatWs.sendMessage(cat.id, text);
    } else {
      // REST fallback
      api.sendMessage(cat.id, text).catch(() => {});
      setIsTyping(true);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const renderMessage = (msg: Message) => {
    if (msg.msgType === 'task' && msg.taskData) {
      const td = msg.taskData;
      return (
        <div key={msg.id} className="message system">
          <div className="task-card">
            <div className="task-card-header">
              <span className="task-card-icon">📋</span>
              <span className="task-card-label">任务单</span>
              <span className={`task-card-status ${td.status}`}>
                {td.status === 'pending' && '待处理'}
                {td.status === 'matching' && '🔍 匹配中...'}
                {td.status === 'in_progress' && '⏳ 进行中'}
                {td.status === 'completed' && '✅ 已完成'}
              </span>
            </div>
            <h4 className="task-card-title">{td.title}</h4>
            <div className="task-card-footer">
              {td.assignedCat && <span className="task-card-cat">执行: {td.assignedCat}</span>}
              {td.price != null && <span className="task-card-price">🪙 {td.price}</span>}
            </div>
          </div>
        </div>
      );
    }

    return (
      <div key={msg.id} className={`message ${msg.sender}`}>
        {msg.sender === 'cat' && <span className="msg-avatar">{cat.avatar}</span>}
        <div className="msg-content">
          <div className="msg-bubble">
            {msg.content.split('\n').map((line, i) => (
              <span key={i}>{line}{i < msg.content.split('\n').length - 1 && <br />}</span>
            ))}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="chatroom">
      <header className="chatroom-header">
        <button className="back-btn" onClick={() => navigate(-1)}>
          <ArrowLeft size={22} />
        </button>
        <div className="chatroom-cat-info" onClick={() => navigate(`/cat/${cat.id}`)}>
          <div className="chatroom-avatar-wrap">
            <span className="chatroom-avatar">{cat.avatar}</span>
            {cat.type === 'local' && (
              <span className={`chatroom-online-dot ${cat.online ? 'on' : 'off'}`} />
            )}
          </div>
          <div>
            <div className="chatroom-name-row">
              <h2 className="chatroom-name">{cat.name}</h2>
              <span className="chatroom-type">{cat.type === 'local' ? '🖥️' : '☁️'}</span>
              {cat.level > 1 && <span className="chatroom-level">Lv.{cat.level}</span>}
              <span className="chatroom-mood">{MOOD_EMOJI[mood] || '🐱'}</span>
            </div>
            <span className={`chatroom-status ${cat.type === 'local' && !cat.online ? 'offline' : ''}`}>
              {cat.type === 'local' ? (cat.online ? '在线' : '离线') : '永远在线'}
            </span>
          </div>
        </div>
      </header>

      <div className="chatroom-messages">
        {messages.map((msg, idx) => (
          <div key={msg.id}>
            {shouldShowTime(msg, messages[idx - 1]) && (
              <div className="msg-time-sep">{formatMsgTime(msg.timestamp)}</div>
            )}
            {renderMessage(msg)}
          </div>
        ))}
        {isTyping && (
          <div className="message cat">
            <span className="msg-avatar">{cat.avatar}</span>
            <div className="msg-bubble typing">
              <span className="dot"></span>
              <span className="dot"></span>
              <span className="dot"></span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="chatroom-input">
        <input
          type="text"
          placeholder={`跟 ${cat.name} 说点什么...`}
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
