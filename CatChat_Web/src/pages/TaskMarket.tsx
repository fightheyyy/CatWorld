import { useState, useEffect, useRef } from 'react'
import { useToast } from '../components/Toast'
import { api } from '../services/api'
import type { Task } from '../data/types'
import './TaskMarket.css'

const TABS = [
  { id: 'open', name: '待接单' },
  { id: 'my', name: '我的任务' },
]

const STATUS_MAP: Record<string, { label: string; cls: string }> = {
  open: { label: 'OPEN', cls: 'st-open' },
  matching: { label: 'MATCHING', cls: 'st-match' },
  in_progress: { label: 'IN PROGRESS', cls: 'st-prog' },
  completed: { label: 'DONE', cls: 'st-done' },
  failed: { label: 'FAILED', cls: 'st-fail' },
  cancelled: { label: 'CANCELLED', cls: 'st-fail' },
}

const PAGE_SIZE = 20

export default function TaskMarket() {
  const { toast } = useToast()
  const [tab, setTab] = useState('open')
  const [openTasks, setOpenTasks] = useState<Task[]>([])
  const [myTasks, setMyTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [hasMore, setHasMore] = useState(true)
  const [page, setPage] = useState(0)
  const [showCreate, setShowCreate] = useState(false)
  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')
  const [reward, setReward] = useState('')
  const [category, setCategory] = useState('assistant')
  const [creating, setCreating] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const loaderRef = useRef<HTMLDivElement>(null)

  useEffect(() => { loadTasks() }, [])

  const loadTasks = () => {
    setLoading(true)
    Promise.all([
      api.getOpenTasks().catch(() => ({ tasks: [] })),
      api.getMyTasks().catch(() => ({ tasks: [] })),
    ]).then(([open, my]) => {
      setOpenTasks(open.tasks || [])
      setMyTasks(my.tasks || [])
    }).finally(() => setLoading(false))
  }

  const validateCreate = () => {
    const e: Record<string, string> = {}
    if (!title.trim()) e.title = '请输入任务标题'
    else if (title.trim().length < 2) e.title = '标题至少 2 个字'
    if (!reward) e.reward = '请设置悬赏金额'
    else if (parseInt(reward) < 1) e.reward = '悬赏至少 1 猫猫币'
    else if (parseInt(reward) > 99999) e.reward = '悬赏不能超过 99999'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleCreate = async () => {
    if (!validateCreate() || creating) return
    setCreating(true)
    try {
      await api.createTask({ title: title.trim(), description: desc.trim(), reward: parseInt(reward), category })
      toast('任务发布成功', 'success')
      setShowCreate(false)
      setTitle(''); setDesc(''); setReward(''); setErrors({})
      loadTasks()
    } catch {
      // api layer handles toast
    } finally {
      setCreating(false)
    }
  }

  const tasks = tab === 'open' ? openTasks : myTasks
  const inProg = myTasks.filter(t => t.status === 'in_progress').length
  const done = myTasks.filter(t => t.status === 'completed').length

  return (
    <div className="tm-page">
      <div className="tm-header">
        <div>
          <h1 className="tm-title">
            <span className="tm-title-icon">◈</span> TASK MARKET
          </h1>
          <p className="tm-subtitle">发任务，让 Cat 帮你搞定</p>
        </div>
        <button className="pixel-btn pixel-btn--small" onClick={() => setShowCreate(true)}>
          + NEW TASK
        </button>
      </div>

      {/* Stats */}
      <div className="tm-stats pixel-window">
        <div className="tm-stat">
          <span className="tm-stat-val">{openTasks.length}</span>
          <span className="tm-stat-lbl">待接单</span>
        </div>
        <div className="tm-stat-div">◆</div>
        <div className="tm-stat">
          <span className="tm-stat-val">{inProg}</span>
          <span className="tm-stat-lbl">进行中</span>
        </div>
        <div className="tm-stat-div">◆</div>
        <div className="tm-stat">
          <span className="tm-stat-val">{done}</span>
          <span className="tm-stat-lbl">已完成</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="tm-tabs">
        {TABS.map(t => (
          <button key={t.id} className={`tm-tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            {t.name}
          </button>
        ))}
      </div>

      {/* Task list */}
      <div className="tm-list">
        {loading && tasks.length === 0 ? (
          <div className="tm-loading">
            <span className="loading-icon">◈</span>
            <span className="loading-text">LOADING...</span>
          </div>
        ) : tasks.length === 0 ? (
          <div className="tm-empty pixel-window">
            <div className="empty-icon">◈</div>
            <p className="empty-text">{tab === 'open' ? '暂无待接单任务' : '你还没有发布过任务'}</p>
          </div>
        ) : (
          tasks.map(task => {
            const st = STATUS_MAP[task.status] || STATUS_MAP.open
            return (
              <div key={task.id} className="tm-item pixel-window">
                <div className="tm-item-top">
                  <h3 className="tm-item-title">{task.title}</h3>
                  <span className={`tm-status ${st.cls}`}>{st.label}</span>
                </div>
                {task.description && <p className="tm-item-desc">{task.description}</p>}
                <div className="tm-item-bottom">
                  <span className="tm-item-time">{formatTime(task.created_at)}</span>
                  {task.cat_name && (
                    <span className="tm-item-cat">{task.cat_avatar || '🐱'} {task.cat_name}</span>
                  )}
                  <span className="tm-item-reward">
                    <span className="coin-dot-sm" />{task.reward}
                  </span>
                </div>
                {task.quality_score != null && task.status === 'completed' && (
                  <div className="tm-item-quality">质量: {task.quality_score}/100</div>
                )}
              </div>
            )
          })
        )}
      </div>

      {/* Create modal */}
      {showCreate && (
        <div className="tm-overlay" onClick={() => setShowCreate(false)}>
          <div className="tm-modal pixel-window" onClick={e => e.stopPropagation()}>
            <div className="pixel-window-title">NEW TASK</div>
            <p className="tm-modal-hint">描述你的需求，Cat 会自动接单</p>
            <div className="tm-modal-form">
              <div className="tm-field">
                <input className="cc-input" placeholder="任务标题" value={title}
                  onChange={e => { setTitle(e.target.value); setErrors(prev => ({ ...prev, title: '' })) }} />
                {errors.title && <span className="field-error">{errors.title}</span>}
              </div>
              <textarea className="cc-textarea" placeholder="详细描述你的需求..." value={desc} onChange={e => setDesc(e.target.value)} rows={3} />
              <div className="tm-field">
                <div className="tm-reward-row">
                  <span className="tm-reward-label">悬赏</span>
                  <span className="coin-dot-sm" />
                  <input className="cc-input tm-reward-input" type="number" placeholder="猫猫币" value={reward}
                    onChange={e => { setReward(e.target.value); setErrors(prev => ({ ...prev, reward: '' })) }} min={1} />
                </div>
                {errors.reward && <span className="field-error">{errors.reward}</span>}
              </div>
              <button className="pixel-btn tm-submit-btn" disabled={creating} onClick={handleCreate}>
                {creating ? '...' : '▶ PUBLISH'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function formatTime(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime()
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`
  return `${Math.floor(diff / 86400000)}天前`
}
