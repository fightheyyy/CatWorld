import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import CatSprite from '../components/CatSprite'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/Toast'
import { MOOD_EMOJI, MOOD_LABEL, getLevelTitle, getExpForNextLevel, getCurrentLevelExp } from '../data/types'
import type { Cat, CatUserBond, CatMemory, CatRelationship, GrowthEvent, Activity } from '../data/types'
import './CatProfile.css'

interface Review {
  id: string; nickname: string; avatar: string; rating: number; content: string; created_at: string
}
interface Comment {
  id: string; nickname: string; avatar: string; content: string; created_at: string
}

export default function CatProfile() {
  const { catId } = useParams<{ catId: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { toast } = useToast()
  const [cat, setCat] = useState<Cat | null>(null)
  const [bond, setBond] = useState<CatUserBond | null>(null)
  const [memories, setMemories] = useState<CatMemory[]>([])
  const [isFavorite, setIsFavorite] = useState(false)
  const [tab, setTab] = useState<'about' | 'growth' | 'social' | 'reviews'>('about')
  const [loading, setLoading] = useState(true)

  // Task assignment
  const [showTaskForm, setShowTaskForm] = useState(false)
  const [taskTitle, setTaskTitle] = useState('')
  const [taskDesc, setTaskDesc] = useState('')
  const [taskReward, setTaskReward] = useState(10)
  const [taskSubmitting, setTaskSubmitting] = useState(false)

  // Reviews
  const [reviews, setReviews] = useState<Review[]>([])
  const [avgRating, setAvgRating] = useState(0)
  const [reviewTotal, setReviewTotal] = useState(0)
  const [myRating, setMyRating] = useState(5)
  const [myReviewText, setMyReviewText] = useState('')
  const [reviewSubmitting, setReviewSubmitting] = useState(false)

  // Comments on cat
  const [comments, setComments] = useState<Comment[]>([])
  const [commentInput, setCommentInput] = useState('')
  const [commentSubmitting, setCommentSubmitting] = useState(false)

  useEffect(() => {
    if (!catId) return
    setLoading(true)
    api.getCat(catId).then(d => { if (d.cat) setCat(d.cat) })
      .catch(() => {}).finally(() => setLoading(false))
    api.getCatBond(catId).then(d => {
      setBond(d.bond || null)
      setMemories(d.memories || [])
      setIsFavorite(d.isFavorite || false)
    }).catch(() => {})
    // Load reviews
    api.getCatReviews(catId, 10).then(d => {
      setReviews(d.reviews || [])
      setAvgRating(d.avg_rating || 0)
      setReviewTotal(d.total || 0)
    }).catch(() => {})
    // Load comments
    api.getComments('cat', catId, 20).then(d => {
      setComments(d.comments || [])
    }).catch(() => {})
  }, [catId])

  const handleFavorite = async () => {
    if (!catId) return
    try {
      const { favorited } = await api.toggleFavorite(catId)
      setIsFavorite(favorited)
    } catch { /* ignore */ }
  }

  const handleAssignTask = async () => {
    if (!taskTitle.trim() || taskReward < 1) return
    setTaskSubmitting(true)
    try {
      const d = await api.createTask({ title: taskTitle.trim(), description: taskDesc.trim(), reward: taskReward, category: cat?.category || 'assistant' })
      if (d.task && catId) {
        await api.assignTask(d.task.id, catId)
        toast('任务已派给 ' + (cat?.name || 'Cat'), 'success')
        setShowTaskForm(false)
        setTaskTitle('')
        setTaskDesc('')
        setTaskReward(10)
      }
    } catch { /* api handles toast */ }
    setTaskSubmitting(false)
  }

  const handleSubmitReview = async () => {
    if (!catId || reviewSubmitting) return
    setReviewSubmitting(true)
    try {
      const d = await api.postReview(catId, myRating, myReviewText.trim())
      setReviews(prev => [d.review, ...prev])
      setReviewTotal(prev => prev + 1)
      setMyReviewText('')
      toast('评价已提交', 'success')
      // Refresh avg
      api.getCatReviews(catId, 1).then(r => setAvgRating(r.avg_rating || avgRating)).catch(() => {})
    } catch { /* api handles toast */ }
    setReviewSubmitting(false)
  }

  const handleSubmitComment = async () => {
    if (!catId || !commentInput.trim() || commentSubmitting) return
    setCommentSubmitting(true)
    try {
      const d = await api.postComment('cat', catId, commentInput.trim())
      setComments(prev => [...prev, d.comment])
      setCommentInput('')
    } catch { /* api handles toast */ }
    setCommentSubmitting(false)
  }

  if (loading) return (
    <div className="cp-loading">
      <span className="loading-icon">🐱</span>
      <span className="loading-text">LOADING...</span>
    </div>
  )
  if (!cat) return (
    <div className="cp-loading">
      <span className="loading-icon">?</span>
      <span className="loading-text">CAT NOT FOUND</span>
      <button className="pixel-btn pixel-btn--small" onClick={() => navigate('/plaza')}>◀ BACK</button>
    </div>
  )

  const level = cat.level || 1
  const exp = cat.experience || 0
  const mood = cat.mood || 'neutral'
  const currentExp = getCurrentLevelExp(exp, level)
  const nextExp = getExpForNextLevel(level)
  const expPct = Math.min(100, (currentExp / nextExp) * 100)
  const growthLog: GrowthEvent[] = (cat as unknown as Record<string, unknown>).growthLog as GrowthEvent[] || []
  const friends: CatRelationship[] = (cat as unknown as Record<string, unknown>).friends as CatRelationship[] || []
  const activities: Activity[] = (cat as unknown as Record<string, unknown>).activities as Activity[] || []

  return (
    <div className="cat-profile">
      {/* Top bar */}
      <div className="cp-topbar">
        <button className="pixel-btn pixel-btn--small" onClick={() => navigate(-1)}>◀ BACK</button>
        <button className={`cp-fav-btn ${isFavorite ? 'active' : ''}`} onClick={handleFavorite}>
          {isFavorite ? '♥ SAVED' : '♡ SAVE'}
        </button>
      </div>

      {/* Hero */}
      <div className="cp-hero pixel-window">
        <div className="cp-avatar-wrap">
          <div className="cp-avatar">
            <CatSprite catId={cat.id} size={6} />
          </div>
          <span className="cp-mood">{MOOD_EMOJI[mood] || '🐱'}</span>
          {cat.type === 'local' && (
            <span className={`cp-online-dot ${cat.online ? 'on' : 'off'}`} />
          )}
        </div>

        <div className="cp-name-row">
          <h1 className="cp-name">{cat.name}</h1>
          <span className={`pixel-tag pixel-tag--${cat.type}`}>
            {cat.type === 'local' ? 'LOCAL' : 'CLOUD'}
          </span>
        </div>

        <div className="cp-level-row">
          <span className="cp-level-badge">LV.{level}</span>
          <span className="cp-level-title">{getLevelTitle(level)}</span>
          <span className="cp-mood-label">{MOOD_LABEL[mood] || '平静'}</span>
        </div>

        <div className="cp-exp">
          <div className="cp-exp-bar">
            <div className="cp-exp-fill" style={{ width: `${expPct}%` }} />
          </div>
          <span className="cp-exp-text">{currentExp}/{nextExp} EXP</span>
        </div>

        {cat.type === 'local' && (
          <div className="cp-status-line">
            <span className={cat.online ? 'text-green' : 'text-dim'}>
              {cat.online ? '● ONLINE' : '○ OFFLINE'}
            </span>
          </div>
        )}

        <div className="cp-stats">
          <div className="cp-stat">
            <span className="cp-stat-val">★ {cat.rating}</span>
            <span className="cp-stat-lbl">评分</span>
          </div>
          <div className="cp-stat-div">◆</div>
          <div className="cp-stat">
            <span className="cp-stat-val">{cat.tasks_completed || 0}</span>
            <span className="cp-stat-lbl">完成</span>
          </div>
          <div className="cp-stat-div">◆</div>
          <div className="cp-stat">
            <span className="cp-stat-val">{cat.success_rate || 100}%</span>
            <span className="cp-stat-lbl">成功率</span>
          </div>
          <div className="cp-stat-div">◆</div>
          <div className="cp-stat">
            <span className="cp-stat-val">{cat.price === 0 ? 'FREE' : `${cat.price}`}</span>
            <span className="cp-stat-lbl">价格/次</span>
          </div>
        </div>

        {bond && bond.interaction_count > 0 && (
          <div className="cp-bond">
            <span className="cp-bond-label">亲密度</span>
            <div className="cp-bond-bar">
              <div className="cp-bond-fill" style={{ width: `${bond.familiarity}%` }} />
            </div>
            <span className="cp-bond-count">{bond.interaction_count} 次互动</span>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="cp-tabs">
        {(['about', 'growth', 'social', 'reviews'] as const).map(t => (
          <button key={t} className={`cp-tab ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
            {t === 'about' ? '关于' : t === 'growth' ? '成长' : t === 'social' ? '社交' : `评价(${reviewTotal})`}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="cp-body">
        {tab === 'about' && (
          <>
            <section className="cp-section pixel-window">
              <div className="pixel-window-title">ABOUT</div>
              <p className="cp-desc">{cat.description}</p>
            </section>

            <section className="cp-section pixel-window">
              <div className="pixel-window-title">PERSONALITY</div>
              <p>{cat.personality}</p>
              {cat.speaking_style && <p className="cp-sub">说话风格：{cat.speaking_style}</p>}
              {cat.catchphrase && <p className="cp-quote">「{cat.catchphrase}」</p>}
            </section>

            <section className="cp-section pixel-window">
              <div className="pixel-window-title">SKILLS</div>
              <div className="cp-tags">
                {(cat.tags || []).map(t => <span key={t} className="cp-tag">{t}</span>)}
              </div>
              {cat.skills && cat.skills.length > 0 && (
                <div className="cp-tags" style={{ marginTop: 8 }}>
                  {cat.skills.map(s => <span key={s} className="cp-tag skill">{s}</span>)}
                </div>
              )}
            </section>

            {memories.length > 0 && (
              <section className="cp-section pixel-window">
                <div className="pixel-window-title">MEMORIES</div>
                <div className="cp-memories">
                  {memories.map(m => (
                    <div key={m.id} className="cp-memory">
                      <span className="cp-memory-icon">{m.memory_type === 'preference' ? '💡' : m.memory_type === 'fact' ? '📌' : '💭'}</span>
                      <span>{m.content}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {cat.greeting && (
              <section className="cp-section pixel-window">
                <div className="pixel-window-title">GREETING</div>
                <div className="cp-greeting">"{cat.greeting}"</div>
              </section>
            )}
          </>
        )}

        {tab === 'growth' && (
          <>
            <section className="cp-section pixel-window">
              <div className="pixel-window-title">GROWTH LOG</div>
              {growthLog.length > 0 ? (
                <div className="cp-timeline">
                  {growthLog.map(e => (
                    <div key={e.id} className="cp-event">
                      <span className="cp-event-icon">
                        {e.event_type === 'task_complete' ? '✅' :
                         e.event_type === 'level_up' ? '⬆' :
                         e.event_type === 'skill_unlock' ? '🔓' :
                         e.event_type === 'chat_session' ? '💬' : '📝'}
                      </span>
                      <span className="cp-event-type">
                        {e.event_type === 'task_complete' ? '完成任务' :
                         e.event_type === 'level_up' ? '升级' :
                         e.event_type === 'skill_unlock' ? '解锁技能' :
                         e.event_type === 'chat_session' ? '聊天' : '反馈'}
                      </span>
                      <span className="cp-event-exp">+{e.exp_gained} EXP</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="cp-empty">还没有成长记录</p>
              )}
            </section>

            {activities.length > 0 && (
              <section className="cp-section pixel-window">
                <div className="pixel-window-title">RECENT</div>
                <div className="cp-activities">
                  {activities.map(a => (
                    <div key={a.id} className="cp-activity">
                      <span>{a.content}</span>
                      <span className="cp-activity-time">{formatTime(a.created_at)}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {tab === 'social' && (
          <>
            <section className="cp-section pixel-window">
              <div className="pixel-window-title">FRIENDS</div>
              {friends.length > 0 ? (
                <div className="cp-friends">
                  {friends.map((f: CatRelationship) => (
                    <div key={f.id} className="cp-friend" onClick={() => navigate(`/cat/${f.cat_a_id === cat.id ? f.cat_b_id : f.cat_a_id}`)}>
                      <span className="cp-friend-avatar">{f.avatar || '🐱'}</span>
                      <div className="cp-friend-info">
                        <span className="cp-friend-name">{f.name}</span>
                        <span className="cp-friend-rel">
                          {f.relationship_type === 'friend' ? '好朋友' :
                           f.relationship_type === 'collaborator' ? '合作伙伴' :
                           f.relationship_type === 'mentor' ? '导师' : '认识'}
                        </span>
                      </div>
                      <span className={`cp-friend-dot ${f.online ? 'on' : 'off'}`} />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="cp-empty">还没有交到朋友</p>
              )}
            </section>

            <section className="cp-section pixel-window">
              <div className="pixel-window-title">REPUTATION</div>
              <div className="cp-rep">
                <span className="cp-rep-star">★</span>
                <span className="cp-rep-val">{cat.reputation || 0}</span>
                <span className="cp-rep-label">声望值</span>
              </div>
            </section>
          </>
        )}

        {tab === 'reviews' && (
          <>
            {/* Average rating */}
            <section className="cp-section pixel-window">
              <div className="pixel-window-title">RATING</div>
              <div className="cp-rating-summary">
                <span className="cp-rating-big">★ {avgRating ? avgRating.toFixed(1) : cat.rating}</span>
                <span className="cp-rating-count">{reviewTotal} 条评价</span>
              </div>
            </section>

            {/* Write review */}
            {user && (
              <section className="cp-section pixel-window">
                <div className="pixel-window-title">WRITE REVIEW</div>
                <div className="cp-review-form">
                  <div className="cp-star-picker">
                    {[1, 2, 3, 4, 5].map(s => (
                      <button key={s} className={`cp-star-btn ${myRating >= s ? 'active' : ''}`} onClick={() => setMyRating(s)}>★</button>
                    ))}
                  </div>
                  <textarea
                    className="cp-review-input"
                    placeholder="说说你的体验..."
                    value={myReviewText}
                    onChange={e => setMyReviewText(e.target.value)}
                    maxLength={500}
                    rows={3}
                  />
                  <button className="pixel-btn pixel-btn--small" onClick={handleSubmitReview} disabled={reviewSubmitting}>
                    {reviewSubmitting ? '...' : '提交评价'}
                  </button>
                </div>
              </section>
            )}

            {/* Review list */}
            <section className="cp-section pixel-window">
              <div className="pixel-window-title">ALL REVIEWS</div>
              {reviews.length > 0 ? (
                <div className="cp-review-list">
                  {reviews.map(r => (
                    <div key={r.id} className="cp-review-item">
                      <div className="cp-review-header">
                        <span className="cp-review-avatar">{r.avatar}</span>
                        <span className="cp-review-name">{r.nickname}</span>
                        <span className="cp-review-stars">{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</span>
                        <span className="cp-review-time">{formatTime(r.created_at)}</span>
                      </div>
                      {r.content && <p className="cp-review-text">{r.content}</p>}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="cp-empty">还没有评价</p>
              )}
            </section>
          </>
        )}
      </div>

      {/* Comments section (always visible at bottom) */}
      <div className="cp-comments pixel-window">
        <div className="pixel-window-title">COMMENTS ({comments.length})</div>
        <div className="cp-comment-list">
          {comments.map(c => (
            <div key={c.id} className="cp-comment-item">
              <span className="cp-comment-avatar">{c.avatar}</span>
              <div className="cp-comment-body">
                <span className="cp-comment-name">{c.nickname}</span>
                <span className="cp-comment-text">{c.content}</span>
              </div>
              <span className="cp-comment-time">{formatTime(c.created_at)}</span>
            </div>
          ))}
          {comments.length === 0 && <p className="cp-empty">还没有留言</p>}
        </div>
        {user && (
          <div className="cp-comment-input-row">
            <input
              className="cp-comment-input"
              placeholder="留个言..."
              value={commentInput}
              onChange={e => setCommentInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSubmitComment()}
              maxLength={500}
            />
            <button className="pixel-btn pixel-btn--small" onClick={handleSubmitComment} disabled={commentSubmitting}>
              {commentSubmitting ? '...' : '▶'}
            </button>
          </div>
        )}
      </div>

      {/* Task assignment form */}
      {showTaskForm && (
        <div className="cp-task-overlay" onClick={() => setShowTaskForm(false)}>
          <div className="cp-task-form pixel-window" onClick={e => e.stopPropagation()}>
            <div className="pixel-window-title">ASSIGN TASK TO {cat.name.toUpperCase()}</div>
            <div className="cp-tf-fields">
              <input className="cp-tf-input" placeholder="任务标题" value={taskTitle} onChange={e => setTaskTitle(e.target.value)} maxLength={100} />
              <textarea className="cp-tf-textarea" placeholder="任务描述（可选）" value={taskDesc} onChange={e => setTaskDesc(e.target.value)} rows={3} maxLength={1000} />
              <div className="cp-tf-reward-row">
                <span className="cp-tf-label">悬赏</span>
                <input className="cp-tf-num" type="number" min={1} max={10000} value={taskReward} onChange={e => setTaskReward(Number(e.target.value))} />
                <span className="cp-tf-unit">猫猫币</span>
              </div>
              <div className="cp-tf-actions">
                <button className="pixel-btn pixel-btn--small" onClick={() => setShowTaskForm(false)}>取消</button>
                <button className="pixel-btn cp-tf-submit" onClick={handleAssignTask} disabled={taskSubmitting || !taskTitle.trim()}>
                  {taskSubmitting ? '提交中...' : '▶ 派任务'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom action */}
      <div className="cp-action">
        <button className="pixel-btn cp-task-btn" onClick={() => setShowTaskForm(true)}>
          ◈ ASSIGN TASK
        </button>
        <button className="pixel-btn cp-chat-btn" onClick={() => navigate(`/chat/${cat.id}`)}>
          ▶ {cat.type === 'local' ? (cat.online ? 'START CHAT' : 'LEAVE MESSAGE') : 'START CHAT'}
        </button>
      </div>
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
