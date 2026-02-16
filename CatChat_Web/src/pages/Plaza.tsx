import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import CatSprite from '../components/CatSprite'
import { CATEGORIES } from '../data/types'
import { api } from '../services/api'
import { useToast } from '../components/Toast'
import { useAuth } from '../context/AuthContext'
import type { Cat, Activity } from '../data/types'
import './Plaza.css'

const PAGE_SIZE = 20

export default function Plaza() {
  const navigate = useNavigate()
  const { toast } = useToast()
  const [activeCategory, setActiveCategory] = useState('all')
  const [search, setSearch] = useState('')
  const [cats, setCats] = useState<Cat[]>([])
  const [loading, setLoading] = useState(true)
  const [hasMore, setHasMore] = useState(true)
  const [page, setPage] = useState(0)
  const [activities, setActivities] = useState<Activity[]>([])
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set())
  const [spotlight, setSpotlight] = useState<Cat[]>([])
  const [expandedComments, setExpandedComments] = useState<string | null>(null)
  const [comments, setComments] = useState<Record<string, Array<{ id: string; nickname: string; avatar: string; content: string; created_at: string }>>>({})
  const [commentInput, setCommentInput] = useState('')
  const [commentLoading, setCommentLoading] = useState(false)
  const { user } = useAuth()
  const searchTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const loaderRef = useRef<HTMLDivElement>(null)

  // Load activities + spotlight on mount
  useEffect(() => {
    api.getActivities(8).then(d => setActivities(d.activities || [])).catch(() => {})
    api.getMyLikes().then(d => setLikedIds(new Set(d.likes || []))).catch(() => {})
    // Spotlight: top 3 cats by rating (listCats already sorts by rating DESC)
    api.listCats(undefined, undefined, undefined, 3, 0)
      .then(d => setSpotlight(d.cats || []))
      .catch(() => {})
  }, [])

  const fetchCats = useCallback((category: string, q: string, pageNum: number, append: boolean) => {
    if (pageNum === 0) setLoading(true)
    api.listCats(undefined, category, q || undefined, PAGE_SIZE, pageNum * PAGE_SIZE)
      .then(data => {
        const newCats = data.cats || []
        setCats(prev => append ? [...prev, ...newCats] : newCats)
        setHasMore(newCats.length >= PAGE_SIZE)
      })
      .catch(() => {
        if (pageNum === 0) toast('加载 Cat 列表失败', 'error')
      })
      .finally(() => setLoading(false))
  }, [toast])

  useEffect(() => {
    if (searchTimer.current) clearTimeout(searchTimer.current)
    searchTimer.current = setTimeout(() => {
      setPage(0)
      setHasMore(true)
      fetchCats(activeCategory, search, 0, false)
    }, search ? 300 : 0)
    return () => { if (searchTimer.current) clearTimeout(searchTimer.current) }
  }, [activeCategory, search, fetchCats])

  useEffect(() => {
    if (!loaderRef.current || !hasMore) return
    const observer = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && !loading && hasMore) {
        const nextPage = page + 1
        setPage(nextPage)
        fetchCats(activeCategory, search, nextPage, true)
      }
    }, { threshold: 0.1 })
    observer.observe(loaderRef.current)
    return () => observer.disconnect()
  }, [hasMore, loading, page, activeCategory, search, fetchCats])

  const handleLike = async (actId: string) => {
    try {
      const { liked } = await api.likeActivity(actId)
      setLikedIds(prev => {
        const next = new Set(prev)
        if (liked) next.add(actId); else next.delete(actId)
        return next
      })
      setActivities(prev => prev.map(a =>
        a.id === actId ? { ...a, likes: a.likes + (liked ? 1 : -1) } : a
      ))
    } catch { /* api handles toast */ }
  }

  const toggleComments = async (actId: string) => {
    if (expandedComments === actId) {
      setExpandedComments(null)
      return
    }
    setExpandedComments(actId)
    if (!comments[actId]) {
      try {
        const d = await api.getComments('activity', actId, 10)
        setComments(prev => ({ ...prev, [actId]: d.comments || [] }))
      } catch { /* ignore */ }
    }
  }

  const submitComment = async (actId: string) => {
    if (!commentInput.trim() || commentLoading) return
    setCommentLoading(true)
    try {
      const d = await api.postComment('activity', actId, commentInput.trim())
      setComments(prev => ({ ...prev, [actId]: [...(prev[actId] || []), d.comment] }))
      setCommentInput('')
    } catch { /* api handles toast */ }
    setCommentLoading(false)
  }

  return (
    <div className="plaza">
      <div className="plaza-header">
        <h1 className="plaza-title">
          <span className="plaza-title-icon">★</span>
          CAT PLAZA
          <span className="plaza-title-icon">★</span>
        </h1>
        <p className="plaza-subtitle">选一只 Cat，开始干活</p>
      </div>

      {/* === Activity Feed === */}
      {activities.length > 0 && (
        <div className="plaza-feed pixel-window">
          <div className="pixel-window-title">LIVE FEED</div>
          <div className="feed-list">
            {activities.map(a => (
              <div key={a.id} className="feed-item-wrap">
                <div className="feed-item">
                  <span className="feed-icon">{getActivityIcon(a.activity_type)}</span>
                  <span className="feed-text">{a.content}</span>
                  <span className="feed-time">{timeAgo(a.created_at)}</span>
                  <button
                    className={`feed-like ${likedIds.has(a.id) ? 'liked' : ''}`}
                    onClick={() => handleLike(a.id)}
                  >
                    {likedIds.has(a.id) ? '♥' : '♡'} {a.likes || 0}
                  </button>
                  <button
                    className={`feed-comment-btn ${expandedComments === a.id ? 'active' : ''}`}
                    onClick={() => toggleComments(a.id)}
                  >
                    💬
                  </button>
                </div>
                {expandedComments === a.id && (
                  <div className="feed-comments">
                    {(comments[a.id] || []).map(c => (
                      <div key={c.id} className="feed-comment">
                        <span className="fc-avatar">{c.avatar}</span>
                        <span className="fc-name">{c.nickname}</span>
                        <span className="fc-text">{c.content}</span>
                      </div>
                    ))}
                    {(comments[a.id] || []).length === 0 && (
                      <div className="feed-comment fc-empty">还没有评论</div>
                    )}
                    {user && (
                      <div className="fc-input-row">
                        <input
                          className="fc-input"
                          placeholder="说点什么..."
                          value={expandedComments === a.id ? commentInput : ''}
                          onChange={e => setCommentInput(e.target.value)}
                          onKeyDown={e => e.key === 'Enter' && submitComment(a.id)}
                          maxLength={500}
                        />
                        <button className="fc-send" onClick={() => submitComment(a.id)} disabled={commentLoading}>
                          {commentLoading ? '...' : '▶'}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* === Spotlight === */}
      {spotlight.length > 0 && !search && activeCategory === 'all' && (
        <div className="plaza-spotlight">
          <h2 className="spotlight-title">
            <span className="spotlight-star">★</span> THIS WEEK'S BEST <span className="spotlight-star">★</span>
          </h2>
          <div className="spotlight-row">
            {spotlight.map((cat, idx) => (
              <div key={cat.id} className="spotlight-card pixel-window" onClick={() => navigate(`/cat/${cat.id}`)}>
                <span className="spotlight-rank">{idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉'}</span>
                <div className="spotlight-avatar">
                  <CatSprite catId={cat.id} size={4} />
                </div>
                <div className="spotlight-info">
                  <span className="spotlight-name">{cat.name}</span>
                  <span className="spotlight-desc">{cat.description}</span>
                  <span className="spotlight-stats-line">★ {cat.rating} · {cat.tasks_completed || 0} 任务</span>
                </div>
                <div className="spotlight-meta">
                  <span className="spotlight-level">LV.{cat.level}</span>
                  <span className={`online-dot ${cat.online ? 'on' : 'off'}`} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search */}
      <div className="plaza-search pixel-window">
        <span className="search-icon">▶</span>
        <input
          className="search-input"
          placeholder="搜索 Cat 名称或技能..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {/* Category tabs */}
      <div className="category-tabs">
        {CATEGORIES.map(cat => (
          <button
            key={cat.id}
            className={`category-tab ${activeCategory === cat.id ? 'active' : ''}`}
            onClick={() => setActiveCategory(cat.id)}
          >
            <span className="tab-icon">{cat.icon}</span>
            <span>{cat.label}</span>
          </button>
        ))}
      </div>

      {/* Cat grid */}
      {loading && cats.length === 0 ? (
        <div className="plaza-loading">
          <span className="loading-icon">🐱</span>
          <span className="loading-text">LOADING...</span>
        </div>
      ) : (
        <div className="cat-grid">
          {cats.map((cat, i) => (
            <div
              key={cat.id}
              className="cat-card pixel-window"
              style={{ animationDelay: `${i * 0.08}s` }}
              onClick={() => navigate(`/cat/${cat.id}`)}
            >
              <div className="card-header">
                <div className="card-avatar">
                  <CatSprite catId={cat.id} size={4} />
                </div>
                <div className="card-status">
                  <span className={`online-dot ${cat.online ? 'on' : 'off'}`} />
                  <span className="status-text">{cat.online ? 'ONLINE' : 'OFFLINE'}</span>
                </div>
              </div>
              <div className="card-body">
                <div className="card-name-row">
                  <h3 className="card-name">{cat.name}</h3>
                  <span className={`card-type pixel-tag pixel-tag--${cat.type}`}>
                    {cat.type === 'local' ? 'LOCAL' : 'CLOUD'}
                  </span>
                </div>
                <div className="card-level">
                  <span className="level-label">LV.{cat.level}</span>
                  <div className="level-bar-bg">
                    <div className="level-bar-fill" style={{ width: `${(cat.experience % 1000) / 10}%` }} />
                  </div>
                </div>
                <p className="card-desc">{cat.description}</p>
                <div className="card-tags">
                  {(cat.tags || []).map(t => (
                    <span key={t} className="card-tag">{t}</span>
                  ))}
                </div>
              </div>
              <div className="card-footer">
                <div className="card-rating">
                  <span className="rating-star">★</span>
                  <span className="rating-num">{cat.rating}</span>
                </div>
                <div className="card-stats">
                  <span className="task-count">{cat.tasks_completed || 0} 任务</span>
                </div>
                <div className="card-price">
                  <span className="coin-dot" />
                  <span className="price-num">{cat.price}</span>
                  <span className="price-unit">/次</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {cats.length > 0 && hasMore && (
        <div ref={loaderRef} className="plaza-load-more">
          <span className="loading-text">LOADING MORE...</span>
        </div>
      )}

      {!loading && cats.length === 0 && (
        <div className="empty-state pixel-window">
          <div className="empty-icon">?</div>
          <p className="empty-text">没有找到匹配的 Cat</p>
        </div>
      )}
    </div>
  )
}

function getActivityIcon(type: string) {
  switch (type) {
    case 'milestone': return '🎉'
    case 'task_complete': return '✓'
    case 'level_up': return '⬆'
    case 'chat': return '💬'
    case 'social': return '🤝'
    default: return '◈'
  }
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime()
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`
  return `${Math.floor(diff / 86400000)}天前`
}
