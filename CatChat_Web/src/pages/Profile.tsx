import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import CatSprite from '../components/CatSprite'
import { api } from '../services/api'
import { useToast } from '../components/Toast'
import './Profile.css'

interface UserProfile {
  id: string
  username: string
  coins: number
  level: number
  exp: number
  cats_created: number
  tasks_completed: number
  created_at: string
}

interface OwnedCat {
  id: string
  name: string
  category: string
  description: string
}

export default function Profile() {
  const navigate = useNavigate()
  const { toast } = useToast()
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [myCats, setMyCats] = useState<OwnedCat[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<'cats' | 'stats'>('cats')

  useEffect(() => {
    Promise.all([
      api.getUserProfile().catch(() => null),
      api.getMyCats().catch(() => ({ cats: [] })),
    ]).then(([p, c]) => {
      setProfile(p)
      setMyCats(c?.cats || [])
    }).finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="pf-page">
        <div className="pf-loading">
          <span className="loading-icon">◈</span>
          <span className="loading-text">LOADING...</span>
        </div>
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="pf-page">
        <div className="pf-login pixel-window">
          <div className="empty-icon">🐱</div>
          <p className="empty-text">登录后查看你的个人主页</p>
          <button className="pixel-btn" onClick={() => navigate('/login')}>▶ LOGIN</button>
        </div>
      </div>
    )
  }

  const expPercent = profile.exp % 100

  return (
    <div className="pf-page">
      {/* Header card */}
      <div className="pf-card pixel-window">
        <div className="pf-card-top">
          <div className="pf-avatar">
            <CatSprite catId={profile.id} size={5} />
          </div>
          <div className="pf-info">
            <h1 className="pf-name">{profile.username}</h1>
            <div className="pf-level">
              <span className="pf-level-badge">LV.{profile.level}</span>
              <div className="pf-exp-bar">
                <div className="pf-exp-fill" style={{ width: `${expPercent}%` }} />
              </div>
              <span className="pf-exp-text">{expPercent}/100</span>
            </div>
          </div>
        </div>
        <div className="pf-coins">
          <span className="pf-coin-icon" />
          <span className="pf-coin-val">{profile.coins}</span>
          <span className="pf-coin-label">猫猫币</span>
        </div>
      </div>

      {/* Quick stats */}
      <div className="pf-quick-stats">
        <div className="pf-qs pixel-window">
          <span className="pf-qs-val">{profile.cats_created}</span>
          <span className="pf-qs-lbl">创建的 Cat</span>
        </div>
        <div className="pf-qs pixel-window">
          <span className="pf-qs-val">{profile.tasks_completed}</span>
          <span className="pf-qs-lbl">完成任务</span>
        </div>
        <div className="pf-qs pixel-window">
          <span className="pf-qs-val">{formatDate(profile.created_at)}</span>
          <span className="pf-qs-lbl">加入时间</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="pf-tabs">
        <button className={`pf-tab ${tab === 'cats' ? 'active' : ''}`} onClick={() => setTab('cats')}>
          我的 Cat
        </button>
        <button className={`pf-tab ${tab === 'stats' ? 'active' : ''}`} onClick={() => setTab('stats')}>
          数据
        </button>
      </div>

      {/* Tab content */}
      {tab === 'cats' && (
        <div className="pf-cats">
          {myCats.length === 0 ? (
            <div className="pf-empty pixel-window">
              <div className="empty-icon">◈</div>
              <p className="empty-text">你还没有创建过 Cat</p>
              <button className="pixel-btn pixel-btn--small" onClick={() => navigate('/create')}>+ CREATE CAT</button>
            </div>
          ) : (
            <div className="pf-cat-grid">
              {myCats.map(cat => (
                <div key={cat.id} className="pf-cat-item pixel-window" onClick={() => navigate(`/cat/${cat.id}`)}>
                  <div className="pf-cat-avatar">
                    <CatSprite catId={cat.id} size={3} />
                  </div>
                  <div className="pf-cat-info">
                    <span className="pf-cat-name">{cat.name}</span>
                    <span className="pf-cat-desc">{cat.description}</span>
                  </div>
                </div>
              ))}
              <div className="pf-cat-item pf-cat-add pixel-window" onClick={() => navigate('/create')}>
                <span className="pf-add-icon">+</span>
                <span className="pf-add-text">创建新 Cat</span>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'stats' && (
        <div className="pf-stats pixel-window">
          <div className="pixel-window-title">STATS</div>
          <div className="pf-stat-rows">
            <div className="pf-stat-row">
              <span className="pf-stat-key">用户 ID</span>
              <span className="pf-stat-value">{profile.id.slice(0, 12)}...</span>
            </div>
            <div className="pf-stat-row">
              <span className="pf-stat-key">等级</span>
              <span className="pf-stat-value">LV.{profile.level}</span>
            </div>
            <div className="pf-stat-row">
              <span className="pf-stat-key">经验值</span>
              <span className="pf-stat-value">{profile.exp} EXP</span>
            </div>
            <div className="pf-stat-row">
              <span className="pf-stat-key">猫猫币</span>
              <span className="pf-stat-value">{profile.coins}</span>
            </div>
            <div className="pf-stat-row">
              <span className="pf-stat-key">创建 Cat</span>
              <span className="pf-stat-value">{profile.cats_created}</span>
            </div>
            <div className="pf-stat-row">
              <span className="pf-stat-key">完成任务</span>
              <span className="pf-stat-value">{profile.tasks_completed}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr)
  return `${d.getMonth() + 1}/${d.getDate()}`
}
