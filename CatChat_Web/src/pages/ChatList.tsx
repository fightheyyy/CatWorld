import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import CatSprite from '../components/CatSprite'
import { api } from '../services/api'
import type { ChatSession } from '../data/types'
import './ChatList.css'

export default function ChatList() {
  const navigate = useNavigate()
  const [sessions, setSessions] = useState<ChatSession[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.getConversations()
      .then(data => {
        if (data.conversations) setSessions(data.conversations)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="chatlist">
      <div className="chatlist-header">
        <h1 className="chatlist-title">
          <span className="chatlist-icon">▶</span>
          CONVERSATIONS
        </h1>
      </div>

      {loading ? (
        <div className="chatlist-loading">
          <span className="loading-icon">🐱</span>
          <span className="loading-text">LOADING...</span>
        </div>
      ) : sessions.length === 0 ? (
        <div className="chatlist-empty pixel-window">
          <div className="empty-icon">💬</div>
          <p className="empty-text">还没有对话记录</p>
          <button className="pixel-btn" onClick={() => navigate('/plaza')}>
            去 Cat 广场 ▶
          </button>
        </div>
      ) : (
        <div className="chatlist-items">
          {sessions.map(s => (
            <div
              key={s.id}
              className="chatlist-item pixel-window"
              onClick={() => navigate(`/chat/${s.cat_id}`)}
            >
              <div className="item-avatar">
                <CatSprite catId={s.cat_id} size={4} />
                <span className={`item-dot ${s.cat_online ? 'on' : 'off'}`} />
              </div>
              <div className="item-info">
                <div className="item-top">
                  <span className="item-name">{s.cat_name}</span>
                  <span className={`pixel-tag pixel-tag--${s.cat_type}`}>
                    {s.cat_type === 'local' ? 'LOCAL' : 'CLOUD'}
                  </span>
                  {s.cat_level && <span className="item-level">LV.{s.cat_level}</span>}
                </div>
                <div className="item-bottom">
                  <span className="item-msg">{s.last_message}</span>
                  <span className="item-time">{s.last_time}</span>
                </div>
              </div>
              {s.unread > 0 && (
                <span className="item-badge">{s.unread}</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
