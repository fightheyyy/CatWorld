import { useState, useRef, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import CatSprite from '../components/CatSprite'
import { api } from '../services/api'
import { chatWs } from '../services/ws'
import { useToast } from '../components/Toast'
import { MOOD_EMOJI } from '../data/types'
import type { Cat, Message } from '../data/types'
import './ChatRoom.css'

export default function ChatRoom() {
  const { catId } = useParams<{ catId: string }>()
  const navigate = useNavigate()
  const { toast } = useToast()
  const [cat, setCat] = useState<Cat | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [typing, setTyping] = useState(false)
  const [sending, setSending] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [hasMore, setHasMore] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const messagesRef = useRef<HTMLDivElement>(null)

  // Load cat info and history
  useEffect(() => {
    if (!catId) return

    api.getCat(catId).then(data => {
      if (data.cat) setCat(data.cat)
    }).catch(() => {
      setLoadError(true)
    })

    api.getMessages(catId, 50, 0).then(data => {
      if (data.messages?.length > 0) {
        const mapped = data.messages.map((m: Record<string, unknown>) => ({
          id: m.id as string,
          sender: m.sender_type as 'user' | 'cat',
          content: m.content as string,
          timestamp: new Date(m.created_at as string),
          catId: m.sender_type === 'cat' ? m.sender_id as string : undefined,
          senderName: m.sender_type === 'cat' ? (m.sender_name as string || undefined) : undefined,
        }))
        setMessages(mapped)
        setHasMore(mapped.length >= 50)
      } else {
        setHasMore(false)
      }
    }).catch(() => {})
  }, [catId])

  // Load more messages (scroll up)
  const loadMore = () => {
    if (!catId || loadingMore || !hasMore) return
    setLoadingMore(true)
    api.getMessages(catId, 50, messages.length).then(data => {
      if (data.messages?.length > 0) {
        const older = data.messages.map((m: Record<string, unknown>) => ({
          id: m.id as string,
          sender: m.sender_type as 'user' | 'cat',
          content: m.content as string,
          timestamp: new Date(m.created_at as string),
          catId: m.sender_type === 'cat' ? m.sender_id as string : undefined,
          senderName: m.sender_type === 'cat' ? (m.sender_name as string || undefined) : undefined,
        }))
        setMessages(prev => [...older, ...prev])
        setHasMore(older.length >= 50)
      } else {
        setHasMore(false)
      }
    }).catch(() => {
      toast('加载历史消息失败', 'error')
    }).finally(() => setLoadingMore(false))
  }

  // Show greeting if no messages
  useEffect(() => {
    if (cat && messages.length === 0 && cat.greeting) {
      setMessages([{
        id: 'greeting',
        sender: 'cat',
        content: cat.greeting,
        timestamp: new Date(),
        catId: cat.id,
        senderName: cat.name,
      }])
    }
  }, [cat, messages.length])

  // Listen for WebSocket messages
  useEffect(() => {
    const unsubMsg = chatWs.on('message', (data) => {
      const msg = data.message as Record<string, unknown>
      if (!msg) return
      if ((msg.sender_type as string) === 'cat' && (msg.sender_id as string) === catId) {
        setTyping(false)
        setMessages(prev => [...prev, {
          id: msg.id as string,
          sender: 'cat',
          content: msg.content as string,
          timestamp: new Date(),
          catId: msg.sender_id as string,
          senderName: cat?.name,
        }])
      }
    })

    const unsubStatus = chatWs.on('cat_status', (data) => {
      if (data.catId === catId) {
        setCat(prev => prev ? { ...prev, online: !!data.online, mood: (data.mood as string) || prev.mood } : prev)
      }
    })

    const unsubTyping = chatWs.on('cat_typing', (data) => {
      if (data.catId === catId) setTyping(!!data.typing)
    })

    return () => { unsubMsg(); unsubStatus(); unsubTyping() }
  }, [catId, cat?.name])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, typing])

  const send = async () => {
    const text = input.trim()
    if (!text || !cat || sending) return

    const userMsg: Message = {
      id: `u-${Date.now()}`,
      sender: 'user',
      content: text,
      timestamp: new Date(),
    }
    setMessages(prev => [...prev, userMsg])
    setInput('')
    setTyping(true)
    setSending(true)

    try {
      if (chatWs.isConnected()) {
        chatWs.sendMessage(cat.id, text)
      } else {
        await api.sendMessage(cat.id, text)
      }
    } catch {
      toast('消息发送失败，请重试', 'error')
      setTyping(false)
    } finally {
      setSending(false)
    }
  }

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send()
    }
  }

  const mood = cat?.mood || 'neutral'

  if (loadError) {
    return (
      <div className="chatroom">
        <aside className="chat-sidebar pixel-window">
          <div className="sidebar-cat">
            <div className="sidebar-avatar" style={{ padding: 16, fontSize: 32 }}>?</div>
            <h2 className="sidebar-name" style={{ fontSize: 13 }}>CAT NOT FOUND</h2>
          </div>
          <button className="pixel-btn sidebar-back" onClick={() => navigate('/plaza')}>◀ BACK</button>
        </aside>
        <main className="chat-main">
          <div className="chat-messages" />
        </main>
      </div>
    )
  }

  if (!cat) {
    return (
      <div className="chatroom">
        <aside className="chat-sidebar pixel-window">
          <div className="sidebar-cat">
            <div className="sidebar-avatar" style={{ padding: 16 }}>🐱</div>
            <h2 className="sidebar-name" style={{ fontSize: 13 }}>LOADING...</h2>
          </div>
        </aside>
        <main className="chat-main">
          <div className="chat-messages" />
        </main>
      </div>
    )
  }

  return (
    <div className="chatroom">
      {/* Sidebar: cat info */}
      <aside className="chat-sidebar pixel-window">
        <div className="sidebar-cat">
          <div className="sidebar-avatar">
            <CatSprite catId={cat.id} size={5} />
          </div>
          <h2 className="sidebar-name">{cat.name}</h2>
          <span className={`sidebar-status ${cat.online ? 'on' : ''}`}>
            {cat.online ? '● ONLINE' : '○ OFFLINE'}
          </span>
        </div>

        <div className="sidebar-info">
          <div className="info-row">
            <span className="info-label">TYPE</span>
            <span className={`pixel-tag pixel-tag--${cat.type}`}>
              {cat.type === 'local' ? 'LOCAL' : 'CLOUD'}
            </span>
          </div>
          <div className="info-row">
            <span className="info-label">LEVEL</span>
            <span className="info-value">LV.{cat.level}</span>
          </div>
          <div className="info-row">
            <span className="info-label">MOOD</span>
            <span className="info-value">{MOOD_EMOJI[mood] || '🐱'}</span>
          </div>
          <div className="info-row">
            <span className="info-label">TASKS</span>
            <span className="info-value">{cat.tasks_completed || 0}</span>
          </div>
          <div className="info-row">
            <span className="info-label">PRICE</span>
            <span className="info-value price">
              <span className="coin-dot-sm" />{cat.price}/次
            </span>
          </div>
        </div>

        <div className="sidebar-tags">
          {(cat.tags || []).map(t => (
            <span key={t} className="sidebar-tag">{t}</span>
          ))}
        </div>

        {cat.catchphrase && (
          <div className="sidebar-quote">
            "{cat.catchphrase}"
          </div>
        )}

        <button className="pixel-btn sidebar-back" onClick={() => navigate('/plaza')}>
          ◀ BACK
        </button>
      </aside>

      {/* Main chat area */}
      <main className="chat-main">
        {/* Chat header */}
        <div className="chat-header pixel-window">
          <div className="chat-header-left">
            <span className="header-icon">{cat.avatar}</span>
            <span className="header-name">{cat.name}</span>
            <span className="header-style">— {cat.speaking_style || ''}</span>
          </div>
          <div className="chat-header-right">
            <span className={`header-dot ${cat.online ? 'on' : ''}`} />
            <span className="header-rating">★ {cat.rating}</span>
          </div>
        </div>

        {/* Messages */}
        <div className="chat-messages" ref={messagesRef}>
          {/* Load more */}
          {hasMore && (
            <div className="chat-load-more">
              <button className="pixel-btn pixel-btn--small" onClick={loadMore} disabled={loadingMore}>
                {loadingMore ? '...' : '▲ 加载更多'}
              </button>
            </div>
          )}

          <div className="messages-start">
            <span className="start-line">═══ 对话开始 ═══</span>
          </div>

          {messages.map(msg => (
            <div key={msg.id} className={`msg msg--${msg.sender}`}>
              {msg.sender === 'cat' && (
                <div className="msg-avatar-col">
                  <div className="msg-avatar">
                    <CatSprite catId={cat.id} size={3} />
                  </div>
                </div>
              )}
              <div className="msg-content">
                {msg.sender === 'cat' && (
                  <div className="msg-sender">{msg.senderName || cat.name}</div>
                )}
                <div className={`msg-bubble ${msg.sender === 'cat' ? 'pixel-window' : ''}`}>
                  <span className="msg-text">{msg.content}</span>
                </div>
              </div>
            </div>
          ))}

          {typing && (
            <div className="msg msg--cat">
              <div className="msg-avatar-col">
                <div className="msg-avatar">
                  <CatSprite catId={cat.id} size={3} />
                </div>
              </div>
              <div className="msg-content">
                <div className="msg-sender">{cat.name}</div>
                <div className="msg-bubble pixel-window typing-bubble">
                  <span className="typing-dots">
                    <span>.</span><span>.</span><span>.</span>
                  </span>
                </div>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <div className="chat-input-bar pixel-window">
          <textarea
            className="chat-input"
            placeholder="输入消息..."
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKey}
            rows={1}
          />
          <button className="pixel-btn send-btn" onClick={send} disabled={!input.trim() || sending}>
            {sending ? '...' : 'SEND ▶'}
          </button>
        </div>
      </main>
    </div>
  )
}
