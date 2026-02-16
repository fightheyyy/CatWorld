import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { chatWs } from '../services/ws';
import type { ChatSession } from '../data/types';
import './Chat.css';

export default function Chat() {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [loading, setLoading] = useState(true);

  const loadSessions = () => {
    api.getConversations().then(data => {
      if (data.conversations) setSessions(data.conversations);
    }).catch(() => {}).finally(() => setLoading(false));
  };

  useEffect(() => {
    loadSessions();
    // Refresh when new messages arrive
    const unsub = chatWs.on('message', () => loadSessions());
    return () => unsub();
  }, []);

  const formatTime = (dateStr: string | null) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    if (diff < 60000) return '刚刚';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
    const h = date.getHours().toString().padStart(2, '0');
    const m = date.getMinutes().toString().padStart(2, '0');
    if (diff < 86400000 && now.getDate() === date.getDate()) return `${h}:${m}`;
    if (diff < 172800000) return `昨天 ${h}:${m}`;
    return `${date.getMonth() + 1}/${date.getDate()}`;
  };

  const SkeletonSessions = () => (
    <>
      {[1, 2, 3].map(i => (
        <div key={i} className="session-skeleton">
          <div className="skeleton-avatar" />
          <div className="skeleton-lines">
            <div className="skeleton-line w60" />
            <div className="skeleton-line w80" />
          </div>
        </div>
      ))}
    </>
  );

  return (
    <div className="chat-page">
      <header className="chat-header">
        <h1>聊天</h1>
      </header>
      <div className="session-list">
        {loading ? (
          <SkeletonSessions />
        ) : sessions.length > 0 ? (
          sessions.map(session => (
            <div
              key={session.id}
              className={`session-item ${session.unread > 0 ? 'has-unread' : ''}`}
              onClick={() => navigate(`/chat/${session.cat_id}`)}
            >
              <div className="session-avatar-wrap">
                <div className="session-avatar">{session.cat_avatar}</div>
                {session.cat_type === 'local' && (
                  <span className={`session-online-dot ${session.cat_online ? 'on' : 'off'}`} />
                )}
              </div>
              <div className="session-info">
                <div className="session-top">
                  <span className="session-name">
                    {session.cat_name}
                    {session.cat_level && session.cat_level > 1 && (
                      <span className="session-level">Lv.{session.cat_level}</span>
                    )}
                  </span>
                  <span className="session-time">{formatTime(session.last_time)}</span>
                </div>
                <div className="session-bottom">
                  <span className="session-last">{session.last_message || '开始聊天吧'}</span>
                  {session.unread > 0 && <span className="session-badge">{session.unread}</span>}
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="empty-chat">
            <span className="empty-emoji">🐱</span>
            <p>还没有聊天记录</p>
            <p className="empty-hint">去广场找一只 Cat 聊聊吧</p>
          </div>
        )}
      </div>
    </div>
  );
}
