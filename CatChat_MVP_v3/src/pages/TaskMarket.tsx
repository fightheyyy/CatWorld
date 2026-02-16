import { useState, useEffect } from 'react';
import { Plus, Clock, CheckCircle, Search as SearchIcon, Loader, AlertCircle } from 'lucide-react';
import { api } from '../services/api';
import type { Task } from '../data/types';
import './TaskMarket.css';

const STATUS_TABS = [
  { id: 'all', name: '全部' },
  { id: 'open', name: '待接单' },
  { id: 'matching', name: '匹配中' },
  { id: 'in_progress', name: '进行中' },
  { id: 'completed', name: '已完成' },
];

const STATUS_CONFIG: Record<string, { icon: React.ReactNode; label: string; className: string }> = {
  open: { icon: <AlertCircle size={14} />, label: '待接单', className: 'status-open' },
  matching: { icon: <SearchIcon size={14} />, label: '匹配中', className: 'status-matching' },
  in_progress: { icon: <Loader size={14} />, label: '进行中', className: 'status-progress' },
  completed: { icon: <CheckCircle size={14} />, label: '已完成', className: 'status-done' },
  failed: { icon: <AlertCircle size={14} />, label: '失败', className: 'status-failed' },
  cancelled: { icon: <AlertCircle size={14} />, label: '已取消', className: 'status-failed' },
};

export default function TaskMarket() {
  const [activeTab, setActiveTab] = useState('all');
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newReward, setNewReward] = useState('');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadTasks();
  }, []);

  const loadTasks = () => {
    setLoading(true);
    api.getMyTasks().then(data => {
      if (data.tasks) setTasks(data.tasks);
    }).catch(() => {}).finally(() => setLoading(false));
  };

  const filtered = activeTab === 'all' ? tasks : tasks.filter(t => t.status === activeTab);

  const formatTime = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    if (diff < 60000) return '刚刚';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
    return `${Math.floor(diff / 86400000)}天前`;
  };

  const handleCreate = async () => {
    if (!newTitle.trim() || !newReward) return;
    try {
      await api.createTask({
        title: newTitle.trim(),
        description: newDesc.trim(),
        reward: parseInt(newReward),
        category: 'assistant',
      });
      setShowCreate(false);
      setNewTitle('');
      setNewDesc('');
      setNewReward('');
      loadTasks();
    } catch { /* ignore */ }
  };

  const inProgress = tasks.filter(t => t.status === 'in_progress').length;
  const completed = tasks.filter(t => t.status === 'completed').length;
  const totalSpent = tasks.reduce((s, t) => s + t.reward, 0);

  return (
    <div className="task-page">
      <header className="task-header">
        <div>
          <h1>任务市场</h1>
          <p className="task-subtitle">发任务，让 Cat 帮你搞定</p>
        </div>
        <button className="new-task-btn" onClick={() => setShowCreate(true)}>
          <Plus size={18} />
          发任务
        </button>
      </header>

      <div className="task-summary">
        <div className="summary-item">
          <span className="summary-value">{inProgress}</span>
          <span className="summary-label">进行中</span>
        </div>
        <div className="summary-item">
          <span className="summary-value">{completed}</span>
          <span className="summary-label">已完成</span>
        </div>
        <div className="summary-item">
          <span className="summary-value">🪙 {totalSpent}</span>
          <span className="summary-label">总花费</span>
        </div>
      </div>

      <div className="task-tabs">
        {STATUS_TABS.map(tab => (
          <button
            key={tab.id}
            className={`task-tab ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.name}
          </button>
        ))}
      </div>

      <div className="task-list">
        {loading && tasks.length === 0 ? (
          [1, 2, 3].map(i => (
            <div key={i} className="task-item" style={{ animation: `pulse 1.5s infinite`, opacity: 0.5 }}>
              <div className="task-item-top">
                <h3 className="task-title" style={{ background: 'var(--cat-surface-2)', color: 'transparent', borderRadius: 6, width: '60%' }}>加载中</h3>
              </div>
              <p className="task-desc" style={{ background: 'var(--cat-surface-2)', color: 'transparent', borderRadius: 6 }}>加载中...</p>
            </div>
          ))
        ) : filtered.length > 0 ? (
          filtered.map(task => {
          const sc = STATUS_CONFIG[task.status] || STATUS_CONFIG.open;
          return (
            <div key={task.id} className="task-item">
              <div className="task-item-top">
                <h3 className="task-title">{task.title}</h3>
                <span className={`task-status ${sc.className}`}>
                  {sc.icon} {sc.label}
                </span>
              </div>
              {task.description && <p className="task-desc">{task.description}</p>}
              <div className="task-item-bottom">
                <div className="task-meta">
                  <Clock size={12} />
                  <span>{formatTime(task.created_at)}</span>
                </div>
                {task.cat_name && (
                  <div className="task-assigned">
                    <span className="assigned-avatar">{task.cat_avatar}</span>
                    <span>{task.cat_name}</span>
                  </div>
                )}
                <span className="task-reward">🪙 {task.reward}</span>
              </div>
              {task.quality_score != null && task.status === 'completed' && (
                <div className="task-quality">
                  质量评分: {task.quality_score}/100
                </div>
              )}
            </div>
          );
        })
        ) : (
          <div className="empty-tasks">
            <span>📋</span>
            <p>{activeTab === 'all' ? '还没有发布过任务' : '暂无此状态的任务'}</p>
          </div>
        )}
      </div>

      {showCreate && (
        <div className="modal-overlay" onClick={() => setShowCreate(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h2>发布新任务</h2>
            <p className="modal-hint">描述你的需求，Cat 会自动接单</p>
            <div className="modal-form">
              <input
                type="text"
                placeholder="任务标题"
                value={newTitle}
                onChange={e => setNewTitle(e.target.value)}
              />
              <textarea
                placeholder="详细描述你的需求..."
                value={newDesc}
                onChange={e => setNewDesc(e.target.value)}
                rows={3}
              />
              <div className="reward-input">
                <span className="reward-label">🪙 悬赏</span>
                <input
                  type="number"
                  placeholder="猫猫币数量"
                  value={newReward}
                  onChange={e => setNewReward(e.target.value)}
                  min={1}
                />
              </div>
              <button
                className={`modal-submit ${newTitle.trim() && newReward ? 'active' : ''}`}
                onClick={handleCreate}
                disabled={!newTitle.trim() || !newReward}
              >
                发布任务
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
