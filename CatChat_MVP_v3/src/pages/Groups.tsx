import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Users, MessageCircle } from 'lucide-react';
import { api } from '../services/api';
import type { GroupChat } from '../data/types';
import './Groups.css';

export default function Groups() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<'my' | 'public'>('my');
  const [myGroups, setMyGroups] = useState<GroupChat[]>([]);
  const [publicGroups, setPublicGroups] = useState<GroupChat[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newType, setNewType] = useState('project');
  const [isPublic, setIsPublic] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadGroups();
  }, []);

  const loadGroups = () => {
    setLoading(true);
    Promise.all([
      api.getMyGroups().catch(() => ({ groups: [] })),
      api.getPublicGroups().catch(() => ({ groups: [] })),
    ]).then(([my, pub]) => {
      setMyGroups(my.groups || []);
      setPublicGroups(pub.groups || []);
    }).finally(() => setLoading(false));
  };

  const handleCreate = async () => {
    if (!newName.trim()) return;
    try {
      const { group } = await api.createGroup({
        name: newName.trim(),
        description: newDesc.trim(),
        type: newType,
        isPublic,
      });
      setShowCreate(false);
      setNewName('');
      setNewDesc('');
      if (group) navigate(`/groups/${group.id}`);
      else loadGroups();
    } catch { /* ignore */ }
  };

  const handleJoin = async (groupId: string) => {
    try {
      await api.joinGroup(groupId);
      navigate(`/groups/${groupId}`);
    } catch { /* ignore */ }
  };

  const groups = tab === 'my' ? myGroups : publicGroups;

  const GROUP_TYPE_EMOJI: Record<string, string> = {
    project: '📁',
    social: '🎉',
    study: '📚',
    work: '💼',
  };

  return (
    <div className="groups-page">
      <header className="groups-header">
        <div>
          <h1>群聊</h1>
          <p className="groups-subtitle">多人 + 多 Cat 协作</p>
        </div>
        <button className="new-group-btn" onClick={() => setShowCreate(true)}>
          <Plus size={18} />
          建群
        </button>
      </header>

      <div className="groups-tabs">
        <button className={`groups-tab ${tab === 'my' ? 'active' : ''}`} onClick={() => setTab('my')}>
          我的群聊
        </button>
        <button className={`groups-tab ${tab === 'public' ? 'active' : ''}`} onClick={() => setTab('public')}>
          公开群聊
        </button>
      </div>

      <div className="groups-list">
        {groups.map(g => (
          <div key={g.id} className="group-item" onClick={() => tab === 'my' ? navigate(`/groups/${g.id}`) : handleJoin(g.id)}>
            <div className="group-avatar">{g.avatar || GROUP_TYPE_EMOJI[g.type] || '🏠'}</div>
            <div className="group-info">
              <div className="group-name-row">
                <span className="group-name">{g.name}</span>
                {g.is_public ? <span className="group-public-badge">公开</span> : null}
              </div>
              <p className="group-desc">{g.description || '暂无描述'}</p>
              <div className="group-meta">
                <span><Users size={12} /> {g.memberCount || 0} 人</span>
                <span><MessageCircle size={12} /> {g.catCount || 0} 只 Cat</span>
              </div>
            </div>
            {tab === 'public' && (
              <button className="join-btn" onClick={(e) => { e.stopPropagation(); handleJoin(g.id); }}>
                加入
              </button>
            )}
          </div>
        ))}
        {!loading && groups.length === 0 && (
          <div className="empty-groups">
            <span>🏠</span>
            <p>{tab === 'my' ? '还没有加入任何群聊' : '暂无公开群聊'}</p>
            <p className="empty-hint">{tab === 'my' ? '创建一个群聊，邀请 Cat 一起协作吧' : ''}</p>
          </div>
        )}
      </div>

      {showCreate && (
        <div className="modal-overlay" onClick={() => setShowCreate(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h2>创建群聊</h2>
            <p className="modal-hint">邀请多人和多只 Cat 一起协作</p>
            <div className="modal-form">
              <input
                type="text"
                placeholder="群聊名称"
                value={newName}
                onChange={e => setNewName(e.target.value)}
                maxLength={30}
              />
              <textarea
                placeholder="群聊描述（选填）"
                value={newDesc}
                onChange={e => setNewDesc(e.target.value)}
                rows={2}
              />
              <div className="group-type-select">
                {[
                  { id: 'project', name: '📁 项目' },
                  { id: 'social', name: '🎉 社交' },
                  { id: 'study', name: '📚 学习' },
                  { id: 'work', name: '💼 工作' },
                ].map(t => (
                  <button
                    key={t.id}
                    className={`group-type-option ${newType === t.id ? 'selected' : ''}`}
                    onClick={() => setNewType(t.id)}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
              <label className="public-toggle">
                <input type="checkbox" checked={isPublic} onChange={e => setIsPublic(e.target.checked)} />
                <span>公开群聊（所有人可搜索加入）</span>
              </label>
              <button
                className={`modal-submit ${newName.trim() ? 'active' : ''}`}
                onClick={handleCreate}
                disabled={!newName.trim()}
              >
                创建群聊
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
