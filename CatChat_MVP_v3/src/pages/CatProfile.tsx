import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Star, MessageCircle, Heart, Clock, CheckCircle, Zap, Brain, Users, TrendingUp } from 'lucide-react';
import { api } from '../services/api';
import { MOOD_EMOJI, MOOD_LABEL, getLevelTitle, getExpForNextLevel, getCurrentLevelExp } from '../data/types';
import type { Cat, CatUserBond, CatMemory, Activity, CatRelationship } from '../data/types';
import './CatProfile.css';

export default function CatProfile() {
  const { catId } = useParams();
  const navigate = useNavigate();
  const [cat, setCat] = useState<Cat | null>(null);
  const [bond, setBond] = useState<CatUserBond | null>(null);
  const [memories, setMemories] = useState<CatMemory[]>([]);
  const [isFavorite, setIsFavorite] = useState(false);
  const [activeTab, setActiveTab] = useState<'about' | 'growth' | 'social'>('about');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!catId) return;
    setLoading(true);

    api.getCat(catId).then(data => {
      if (data.cat) setCat(data.cat);
    }).catch(() => {}).finally(() => setLoading(false));

    api.getCatBond(catId).then(data => {
      setBond(data.bond);
      setMemories(data.memories || []);
      setIsFavorite(data.isFavorite || false);
    }).catch(() => {});
  }, [catId]);

  const handleFavorite = async () => {
    if (!catId) return;
    try {
      const { favorited } = await api.toggleFavorite(catId);
      setIsFavorite(favorited);
    } catch { /* ignore */ }
  };

  if (loading) return <div className="loading-page">🐱</div>;
  if (!cat) return <div className="not-found">Cat 不存在 😿</div>;

  const level = cat.level || 1;
  const exp = cat.experience || 0;
  const mood = cat.mood || 'neutral';
  const currentLevelExp = getCurrentLevelExp(exp, level);
  const nextLevelExp = getExpForNextLevel(level);
  const expPercent = Math.min(100, (currentLevelExp / nextLevelExp) * 100);
  const tasksCompleted = cat.tasks_completed ?? cat.tasksCompleted ?? 0;
  const successRate = cat.success_rate ?? cat.successRate ?? 100;
  const friends = cat.friends || [];
  const activities = cat.activities || [];

  return (
    <div className="cat-profile">
      <header className="profile-header">
        <button className="back-btn" onClick={() => navigate(-1)}>
          <ArrowLeft size={22} />
        </button>
        <button className={`like-btn ${isFavorite ? 'liked' : ''}`} onClick={handleFavorite}>
          <Heart size={20} fill={isFavorite ? '#FF6B9D' : 'none'} />
        </button>
      </header>

      <div className="profile-hero">
        <div className="profile-avatar-wrap">
          <span className="profile-avatar">{cat.avatar}</span>
          {cat.type === 'local' && (
            <span className={`profile-online-dot ${cat.online ? 'on' : 'off'}`} />
          )}
          <span className="profile-mood">{MOOD_EMOJI[mood] || '🐱'}</span>
        </div>
        <div className="profile-name-row">
          <h1 className="profile-name">{cat.name}</h1>
          <span className={`profile-type-badge ${cat.type}`}>
            {cat.type === 'local' ? '🖥️ 本地' : '☁️ 云端'}
          </span>
        </div>

        <div className="profile-level-row">
          <span className="level-badge">Lv.{level}</span>
          <span className="level-title">{getLevelTitle(level)}</span>
          <span className="mood-label">{MOOD_LABEL[mood] || '平静'}</span>
        </div>

        <div className="exp-bar-wrap">
          <div className="exp-bar">
            <div className="exp-fill" style={{ width: `${expPercent}%` }} />
          </div>
          <span className="exp-text">{currentLevelExp}/{nextLevelExp} EXP</span>
        </div>

        {cat.type === 'local' && (
          <div className="profile-status-bar">
            <span className={`status-indicator ${cat.online ? 'online' : 'offline'}`}>
              {cat.online ? '● 在线' : '● 离线'}
            </span>
            {(cat.response_time || cat.responseTime) && (
              <span className="response-time"><Clock size={12} /> {cat.response_time || cat.responseTime}</span>
            )}
          </div>
        )}

        <div className="profile-stats">
          <div className="stat">
            <Star size={14} fill="#FFB347" stroke="#FFB347" />
            <span className="stat-value">{cat.rating}</span>
            <span className="stat-label">评分</span>
          </div>
          <div className="stat-divider" />
          <div className="stat">
            <CheckCircle size={14} />
            <span className="stat-value">{tasksCompleted}</span>
            <span className="stat-label">完成</span>
          </div>
          <div className="stat-divider" />
          <div className="stat">
            <Zap size={14} />
            <span className="stat-value">{successRate}%</span>
            <span className="stat-label">成功率</span>
          </div>
          <div className="stat-divider" />
          <div className="stat">
            <span className="stat-value">{cat.price === 0 ? '免费' : `🪙${cat.price}`}</span>
            <span className="stat-label">价格</span>
          </div>
        </div>

        {bond && bond.interaction_count > 0 && (
          <div className="bond-bar">
            <span className="bond-label">🤝 亲密度</span>
            <div className="bond-meter">
              <div className="bond-fill" style={{ width: `${bond.familiarity}%` }} />
            </div>
            <span className="bond-count">{bond.interaction_count} 次互动</span>
          </div>
        )}
      </div>

      <div className="profile-tabs">
        <button className={`profile-tab ${activeTab === 'about' ? 'active' : ''}`} onClick={() => setActiveTab('about')}>
          关于
        </button>
        <button className={`profile-tab ${activeTab === 'growth' ? 'active' : ''}`} onClick={() => setActiveTab('growth')}>
          <TrendingUp size={14} /> 成长
        </button>
        <button className={`profile-tab ${activeTab === 'social' ? 'active' : ''}`} onClick={() => setActiveTab('social')}>
          <Users size={14} /> 社交
        </button>
      </div>

      <div className="profile-body">
        {activeTab === 'about' && (
          <>
            <section className="profile-section">
              <h3>关于</h3>
              <p>{cat.description}</p>
            </section>

            <section className="profile-section">
              <h3>性格</h3>
              <p>{cat.personality}</p>
              {cat.speaking_style && (
                <p className="speaking-style">说话风格：{cat.speaking_style}</p>
              )}
              {cat.catchphrase && (
                <p className="catchphrase">口头禅：「{cat.catchphrase}」</p>
              )}
            </section>

            <section className="profile-section">
              <h3>擅长</h3>
              <div className="profile-tags">
                {cat.tags.map(tag => <span key={tag} className="profile-tag">{tag}</span>)}
              </div>
            </section>

            {cat.skills && cat.skills.length > 0 && (
              <section className="profile-section">
                <h3>已解锁技能</h3>
                <div className="profile-tags">
                  {cat.skills.map(skill => <span key={skill} className="profile-tag skill">{skill}</span>)}
                </div>
              </section>
            )}

            {memories.length > 0 && (
              <section className="profile-section">
                <h3><Brain size={14} /> 它记得的事</h3>
                <div className="memory-list">
                  {memories.map(m => (
                    <div key={m.id} className="memory-item">
                      <span className="memory-type">{m.memory_type === 'preference' ? '💡' : m.memory_type === 'fact' ? '📌' : '💭'}</span>
                      <span className="memory-content">{m.content}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className="profile-section">
              <h3>打个招呼</h3>
              <div className="greeting-bubble">{cat.greeting}</div>
            </section>
          </>
        )}

        {activeTab === 'growth' && (
          <>
            <section className="profile-section">
              <h3>成长轨迹</h3>
              {cat.growthLog && cat.growthLog.length > 0 ? (
                <div className="growth-timeline">
                  {cat.growthLog.map(event => (
                    <div key={event.id} className="growth-event">
                      <span className="growth-icon">
                        {event.event_type === 'task_complete' ? '✅' :
                         event.event_type === 'level_up' ? '⬆️' :
                         event.event_type === 'skill_unlock' ? '🔓' :
                         event.event_type === 'chat_session' ? '💬' :
                         event.event_type === 'collab_bonus' ? '🤝' : '📝'}
                      </span>
                      <div className="growth-detail">
                        <span className="growth-type">
                          {event.event_type === 'task_complete' ? '完成任务' :
                           event.event_type === 'level_up' ? '升级' :
                           event.event_type === 'skill_unlock' ? '解锁技能' :
                           event.event_type === 'chat_session' ? '聊天' :
                           event.event_type === 'collab_bonus' ? '协作奖励' : '反馈'}
                        </span>
                        <span className="growth-exp">+{event.exp_gained} EXP</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="empty-hint">还没有成长记录，去和它聊聊吧</p>
              )}
            </section>

            {activities.length > 0 && (
              <section className="profile-section">
                <h3>最近动态</h3>
                <div className="activity-list">
                  {activities.map(a => (
                    <div key={a.id} className="activity-item">
                      <span className="activity-content">{a.content}</span>
                      <span className="activity-time">{formatTime(a.created_at)}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {activeTab === 'social' && (
          <>
            <section className="profile-section">
              <h3>Cat 朋友</h3>
              {friends.length > 0 ? (
                <div className="friends-list">
                  {friends.map((f: CatRelationship) => (
                    <div key={f.id} className="friend-item" onClick={() => navigate(`/cat/${f.cat_a_id === cat.id ? f.cat_b_id : f.cat_a_id}`)}>
                      <span className="friend-avatar">{f.avatar}</span>
                      <div className="friend-info">
                        <span className="friend-name">{f.name}</span>
                        <span className="friend-type">{f.relationship_type === 'friend' ? '好朋友' : f.relationship_type === 'collaborator' ? '合作伙伴' : f.relationship_type === 'mentor' ? '导师' : '认识'}</span>
                      </div>
                      <div className="friend-meta">
                        <span className={`friend-online ${f.online ? 'on' : 'off'}`}>●</span>
                        {f.level > 1 && <span className="friend-level">Lv.{f.level}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="empty-hint">还没有交到朋友，完成协作任务可以结交新朋友</p>
              )}
            </section>

            <section className="profile-section">
              <h3>声望</h3>
              <div className="reputation-bar">
                <span className="rep-icon">⭐</span>
                <span className="rep-value">{cat.reputation || 0}</span>
                <span className="rep-label">声望值</span>
              </div>
            </section>
          </>
        )}
      </div>

      <div className="profile-action">
        <button className="chat-btn" onClick={() => navigate(`/chat/${cat.id}`)}>
          <MessageCircle size={18} />
          {cat.type === 'local' ? (cat.online ? '开始聊天' : '离线 · 留言') : '开始聊天'}
        </button>
      </div>
    </div>
  );
}

function formatTime(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
  return `${Math.floor(diff / 86400000)}天前`;
}
