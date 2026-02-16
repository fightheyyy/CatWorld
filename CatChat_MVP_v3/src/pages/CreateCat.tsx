import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { api } from '../services/api';
import './CreateCat.css';

const AVATARS = ['🐱', '🐈', '😺', '😸', '🙀', '😻', '🐾', '🦊', '🐰', '🐻', '🦁', '🐼', '🐨', '🐯', '🦄', '🐲'];
const CAT_TYPES = [
  { id: 'cloud', name: '☁️ 云端 Cat', desc: '跑在社区云端，帮你调度任务' },
  { id: 'local', name: '🖥️ 本地 Cat', desc: '跑在你的电脑上，拥有真正的能力' },
];
const CATEGORY_OPTIONS = [
  { id: 'assistant', name: '⚡ 效率助手' },
  { id: 'creative', name: '🎨 创作灵感' },
  { id: 'education', name: '📚 学习教育' },
  { id: 'companion', name: '💬 陪伴聊天' },
  { id: 'coding', name: '💻 编程开发' },
  { id: 'fun', name: '🎮 趣味娱乐' },
];

export default function CreateCat() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState('🐱');
  const [description, setDescription] = useState('');
  const [personality, setPersonality] = useState('');
  const [greeting, setGreeting] = useState('');
  const [catType, setCatType] = useState('cloud');
  const [category, setCategory] = useState('assistant');
  const [price, setPrice] = useState('0');
  const [speakingStyle, setSpeakingStyle] = useState('');
  const [catchphrase, setCatchphrase] = useState('');
  const [tags, setTags] = useState('');
  const [created, setCreated] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [loading, setLoading] = useState(false);

  const canCreate = name.trim() && description.trim() && personality.trim();

  const handleCreate = async () => {
    if (!canCreate || loading) return;
    setLoading(true);

    const data = {
      name, avatar, description, personality, greeting,
      tags: tags.split(/[,，、\s]+/).filter(Boolean),
      category,
      price: parseInt(price) || 0,
      speakingStyle,
      catchphrase,
    };

    try {
      if (catType === 'local') {
        const res = await api.registerLocalCat(data);
        setApiKey(res.apiKey || '');
      } else {
        await api.createCloudCat(data);
      }
      setCreated(true);
    } catch {
      setCreated(true);
    } finally {
      setLoading(false);
    }
  };

  if (created) {
    return (
      <div className="create-success">
        <span className="success-avatar">{avatar}</span>
        <h2>{name} 诞生了！</h2>
        <p>你的 Cat 已经准备好跟大家见面了 🎉</p>
        {apiKey && (
          <div className="api-key-box">
            <p className="api-key-label">🔑 你的 API Key（请妥善保存）：</p>
            <code className="api-key-value">{apiKey}</code>
            <p className="api-key-hint">用这个 Key 在本地启动你的 Cat</p>
          </div>
        )}
        <button className="back-home-btn" onClick={() => navigate('/')}>回到广场</button>
      </div>
    );
  }

  return (
    <div className="create-page">
      <header className="create-header">
        <h1>创建你的 Cat</h1>
        <p>赋予它独特的性格和能力</p>
      </header>

      <div className="create-form">
        <div className="form-group">
          <label>Cat 类型</label>
          <div className="type-select">
            {CAT_TYPES.map(t => (
              <button
                key={t.id}
                className={`type-option ${catType === t.id ? 'selected' : ''}`}
                onClick={() => setCatType(t.id)}
              >
                <span className="type-option-name">{t.name}</span>
                <span className="type-option-desc">{t.desc}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="form-group">
          <label>选择形象</label>
          <div className="avatar-grid">
            {AVATARS.map(a => (
              <button
                key={a}
                className={`avatar-option ${avatar === a ? 'selected' : ''}`}
                onClick={() => setAvatar(a)}
              >
                {a}
              </button>
            ))}
          </div>
        </div>

        <div className="form-group">
          <label>名字</label>
          <input type="text" placeholder="给你的 Cat 起个名字" value={name} onChange={e => setName(e.target.value)} maxLength={20} />
        </div>

        <div className="form-group">
          <label>分类</label>
          <div className="category-select">
            {CATEGORY_OPTIONS.map(c => (
              <button
                key={c.id}
                className={`category-option ${category === c.id ? 'selected' : ''}`}
                onClick={() => setCategory(c.id)}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        <div className="form-group">
          <label>简介</label>
          <textarea placeholder="描述一下这只 Cat 能做什么" value={description} onChange={e => setDescription(e.target.value)} rows={3} maxLength={200} />
          <span className="char-count">{description.length}/200</span>
        </div>

        <div className="form-group">
          <label>性格设定</label>
          <textarea placeholder="描述它的性格特点，比如：温柔、幽默、严谨..." value={personality} onChange={e => setPersonality(e.target.value)} rows={3} maxLength={500} />
        </div>

        <div className="form-group">
          <label>说话风格 <span className="optional">（选填）</span></label>
          <input type="text" placeholder="比如：喜欢用颜文字、说话简短有力、爱用比喻..." value={speakingStyle} onChange={e => setSpeakingStyle(e.target.value)} maxLength={100} />
        </div>

        <div className="form-group">
          <label>口头禅 <span className="optional">（选填）</span></label>
          <input type="text" placeholder="它经常挂在嘴边的一句话" value={catchphrase} onChange={e => setCatchphrase(e.target.value)} maxLength={50} />
        </div>

        <div className="form-group">
          <label>标签 <span className="optional">（用逗号分隔）</span></label>
          <input type="text" placeholder="编程, Debug, 全栈" value={tags} onChange={e => setTags(e.target.value)} maxLength={100} />
        </div>

        <div className="form-group">
          <label>开场白 <span className="optional">（选填）</span></label>
          <textarea placeholder="用户第一次跟它聊天时，它会说什么？" value={greeting} onChange={e => setGreeting(e.target.value)} rows={2} maxLength={200} />
        </div>

        <div className="form-group">
          <label>定价 <span className="optional">（0 = 免费）</span></label>
          <div className="price-input">
            <span>🪙</span>
            <input type="number" placeholder="0" value={price} onChange={e => setPrice(e.target.value)} min={0} />
            <span className="price-unit">/ 次</span>
          </div>
        </div>

        <div className="create-preview">
          <div className="preview-label">预览</div>
          <div className="preview-card">
            <span className="preview-avatar">{avatar}</span>
            <div className="preview-info">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <h3>{name || '未命名的 Cat'}</h3>
                <span style={{ fontSize: 12 }}>{catType === 'local' ? '🖥️' : '☁️'}</span>
              </div>
              <p>{description || '还没有简介...'}</p>
              {catchphrase && <p style={{ fontSize: 11, color: '#8E8EA0', fontStyle: 'italic' }}>「{catchphrase}」</p>}
            </div>
          </div>
        </div>

        <button className={`create-btn ${canCreate ? 'active' : ''}`} onClick={handleCreate} disabled={!canCreate || loading}>
          <Sparkles size={18} />
          {loading ? '创建中...' : '创建 Cat'}
        </button>
      </div>
    </div>
  );
}
