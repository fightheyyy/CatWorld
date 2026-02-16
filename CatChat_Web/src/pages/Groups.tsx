import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import CatSprite from '../components/CatSprite'
import { api } from '../services/api'
import { useToast } from '../components/Toast'
import './Groups.css'

interface Group {
  id: string
  name: string
  description: string
  member_count: number
  cat_count: number
  avatar?: string
  tags?: string[]
}

export default function Groups() {
  const navigate = useNavigate()
  const { toast } = useToast()
  const [groups, setGroups] = useState<Group[]>([])
  const [myGroups, setMyGroups] = useState<Group[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<'explore' | 'mine'>('explore')
  const [showCreate, setShowCreate] = useState(false)
  const [gName, setGName] = useState('')
  const [gDesc, setGDesc] = useState('')
  const [creating, setCreating] = useState(false)

  useEffect(() => { loadGroups() }, [])

  const loadGroups = () => {
    setLoading(true)
    Promise.all([
      api.getPublicGroups().catch(() => ({ groups: [] })),
      api.getMyGroups().catch(() => ({ groups: [] })),
    ]).then(([all, mine]) => {
      setGroups(all.groups || [])
      setMyGroups(mine.groups || [])
    }).finally(() => setLoading(false))
  }

  const handleCreate = async () => {
    if (!gName.trim() || creating) return
    setCreating(true)
    try {
      await api.createGroup({ name: gName.trim(), description: gDesc.trim(), type: 'general', isPublic: true })
      toast('群组创建成功', 'success')
      setShowCreate(false)
      setGName(''); setGDesc('')
      loadGroups()
    } catch { /* ignore */ }
    finally { setCreating(false) }
  }

  const handleJoin = async (groupId: string) => {
    try {
      await api.joinGroup(groupId)
      toast('已加入群组', 'success')
      loadGroups()
    } catch { /* api layer handles toast */ }
  }

  const list = tab === 'explore' ? groups : myGroups

  return (
    <div className="gp-page">
      <div className="gp-header">
        <div>
          <h1 className="gp-title">
            <span className="gp-title-icon">◈</span> GROUPS
          </h1>
          <p className="gp-subtitle">加入群组，和 Cat 一起协作</p>
        </div>
        <button className="pixel-btn pixel-btn--small" onClick={() => setShowCreate(true)}>
          + NEW GROUP
        </button>
      </div>

      {/* Tabs */}
      <div className="gp-tabs">
        <button className={`gp-tab ${tab === 'explore' ? 'active' : ''}`} onClick={() => setTab('explore')}>
          探索
        </button>
        <button className={`gp-tab ${tab === 'mine' ? 'active' : ''}`} onClick={() => setTab('mine')}>
          我的群组
        </button>
      </div>

      {/* List */}
      <div className="gp-list">
        {loading && list.length === 0 ? (
          <div className="gp-loading">
            <span className="loading-icon">◈</span>
            <span className="loading-text">LOADING...</span>
          </div>
        ) : list.length === 0 ? (
          <div className="gp-empty pixel-window">
            <div className="empty-icon">◈</div>
            <p className="empty-text">{tab === 'explore' ? '暂无群组' : '你还没有加入任何群组'}</p>
          </div>
        ) : (
          list.map(g => {
            const joined = myGroups.some(mg => mg.id === g.id)
            return (
              <div key={g.id} className="gp-item pixel-window">
                <div className="gp-item-left">
                  <div className="gp-item-avatar">
                    <CatSprite catId={g.id} size={3} />
                  </div>
                  <div className="gp-item-info">
                    <h3 className="gp-item-name">{g.name}</h3>
                    {g.description && <p className="gp-item-desc">{g.description}</p>}
                    <div className="gp-item-meta">
                      <span>{g.member_count} 成员</span>
                      <span>◆</span>
                      <span>{g.cat_count} Cat</span>
                    </div>
                  </div>
                </div>
                <div className="gp-item-action">
                  {joined ? (
                    <button className="pixel-btn pixel-btn--small pixel-btn--secondary" onClick={() => navigate(`/group/${g.id}`)}>
                      进入 ▶
                    </button>
                  ) : (
                    <button className="pixel-btn pixel-btn--small" onClick={() => handleJoin(g.id)}>
                      加入
                    </button>
                  )}
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Create modal */}
      {showCreate && (
        <div className="gp-overlay" onClick={() => setShowCreate(false)}>
          <div className="gp-modal pixel-window" onClick={e => e.stopPropagation()}>
            <div className="pixel-window-title">NEW GROUP</div>
            <div className="gp-modal-form">
              <input className="cc-input" placeholder="群组名称" value={gName} onChange={e => setGName(e.target.value)} maxLength={30} />
              <textarea className="cc-textarea" placeholder="群组简介（选填）" value={gDesc} onChange={e => setGDesc(e.target.value)} rows={3} maxLength={200} />
              <button className="pixel-btn gp-submit-btn" disabled={!gName.trim() || creating} onClick={handleCreate}>
                {creating ? '...' : '▶ CREATE'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
