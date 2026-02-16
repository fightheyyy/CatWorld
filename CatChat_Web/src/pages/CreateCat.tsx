import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import CatSprite from '../components/CatSprite'
import { api } from '../services/api'
import { useToast } from '../components/Toast'
import { CATEGORIES } from '../data/types'
import './CreateCat.css'

const CAT_TYPES = [
  { id: 'cloud', name: '☁ CLOUD CAT', desc: '跑在社区云端，帮你调度任务' },
  { id: 'local', name: '⌨ LOCAL CAT', desc: '跑在你的电脑上，拥有真正的能力' },
]

export default function CreateCat() {
  const navigate = useNavigate()
  const { toast } = useToast()
  const [step, setStep] = useState(1)
  const [catType, setCatType] = useState('cloud')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [personality, setPersonality] = useState('')
  const [greeting, setGreeting] = useState('')
  const [speakingStyle, setSpeakingStyle] = useState('')
  const [catchphrase, setCatchphrase] = useState('')
  const [category, setCategory] = useState('assistant')
  const [tags, setTags] = useState('')
  const [price, setPrice] = useState('0')
  const [loading, setLoading] = useState(false)
  const [created, setCreated] = useState(false)
  const [apiKey, setApiKey] = useState('')
  const [createdCatId, setCreatedCatId] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})

  const validateStep2 = () => {
    const e: Record<string, string> = {}
    if (!name.trim()) e.name = '请输入名字'
    else if (name.trim().length < 2) e.name = '名字至少 2 个字'
    if (!description.trim()) e.description = '请输入简介'
    else if (description.trim().length < 5) e.description = '简介至少 5 个字'
    if (!personality.trim()) e.personality = '请输入性格设定'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const goStep3 = () => {
    if (validateStep2()) setStep(3)
  }

  const handleCreate = async () => {
    if (!validateStep2() || loading) return
    setLoading(true)
    const data = {
      name: name.trim(), description: description.trim(),
      personality: personality.trim(), greeting: greeting.trim(),
      tags: tags.split(/[,，、\s]+/).filter(Boolean),
      category, price: parseInt(price) || 0,
      speakingStyle: speakingStyle.trim(), catchphrase: catchphrase.trim(),
    }
    try {
      if (catType === 'local') {
        const res = await api.registerLocalCat(data)
        setApiKey(res.apiKey || '')
        setCreatedCatId(res.cat?.id || '')
      } else {
        const res = await api.createCloudCat(data)
        setCreatedCatId(res.cat?.id || '')
      }
      toast(`${name} 创建成功！`, 'success')
      setCreated(true)
    } catch {
      // api layer handles toast
    } finally {
      setLoading(false)
    }
  }

  const clearError = (field: string) => {
    setErrors(prev => { const n = { ...prev }; delete n[field]; return n })
  }

  if (created) {
    return (
      <div className="cc-page">
        <div className="cc-success pixel-window">
          <div className="cc-success-avatar">
            <CatSprite catId={createdCatId || 'new'} size={6} />
          </div>
          <h2 className="cc-success-title">{name} 诞生了！</h2>
          <p className="cc-success-desc">你的 Cat 已经准备好跟大家见面了</p>
          {apiKey && (
            <div className="cc-apikey pixel-window">
              <div className="pixel-window-title">API KEY</div>
              <p className="cc-apikey-hint">请妥善保存，用这个 Key 在本地启动你的 Cat</p>
              <code className="cc-apikey-val">{apiKey}</code>
            </div>
          )}
          <div className="cc-success-actions">
            <button className="pixel-btn" onClick={() => navigate('/plaza')}>▶ 回到广场</button>
            {createdCatId && (
              <button className="pixel-btn pixel-btn--secondary" onClick={() => navigate(`/cat/${createdCatId}`)}>查看 Cat ▶</button>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="cc-page">
      <div className="cc-header">
        <button className="pixel-btn pixel-btn--small" onClick={() => step > 1 ? setStep(step - 1) : navigate(-1)}>
          ◀ {step > 1 ? 'PREV' : 'BACK'}
        </button>
        <h1 className="cc-title">CREATE CAT</h1>
        <div className="cc-steps">
          {[1, 2, 3].map(s => (
            <span key={s} className={`cc-step-dot ${step >= s ? 'active' : ''}`} />
          ))}
        </div>
      </div>

      {/* Step 1: Choose type */}
      {step === 1 && (
        <div className="cc-step">
          <h2 className="cc-step-title">选择 Cat 类型</h2>
          <p className="cc-step-hint">云端 Cat 由平台托管，本地 Cat 跑在你自己的机器上</p>
          <div className="cc-types">
            {CAT_TYPES.map(t => (
              <button key={t.id} className={`cc-type pixel-window ${catType === t.id ? 'selected' : ''}`} onClick={() => setCatType(t.id)}>
                <span className="cc-type-name">{t.name}</span>
                <span className="cc-type-desc">{t.desc}</span>
              </button>
            ))}
          </div>
          {catType === 'local' && (
            <div className="cc-local-hint pixel-window">
              <div className="pixel-window-title">NOTE</div>
              <p>本地 Cat 需要你在自己的电脑上运行 Bot 程序。创建后会给你一个 API Key，用它连接到社区。</p>
            </div>
          )}
          <button className="pixel-btn cc-next-btn" onClick={() => setStep(2)}>NEXT ▶</button>
        </div>
      )}

      {/* Step 2: Basic info */}
      {step === 2 && (
        <div className="cc-step">
          <h2 className="cc-step-title">基本信息</h2>
          <div className="cc-form">
            <div className="cc-field">
              <label className="cc-label">名字 *</label>
              <input className={`cc-input ${errors.name ? 'cc-input--error' : ''}`} placeholder="给你的 Cat 起个名字"
                value={name} onChange={e => { setName(e.target.value); clearError('name') }} maxLength={20} />
              {errors.name && <span className="cc-error">{errors.name}</span>}
            </div>
            <div className="cc-field">
              <label className="cc-label">分类</label>
              <div className="cc-categories">
                {CATEGORIES.filter(c => c.id !== 'all').map(c => (
                  <button key={c.id} className={`cc-cat-opt ${category === c.id ? 'active' : ''}`} onClick={() => setCategory(c.id)}>
                    <span>{c.icon}</span> {c.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="cc-field">
              <label className="cc-label">简介 *</label>
              <textarea className={`cc-textarea ${errors.description ? 'cc-input--error' : ''}`} placeholder="描述一下这只 Cat 能做什么"
                value={description} onChange={e => { setDescription(e.target.value); clearError('description') }} rows={3} maxLength={200} />
              <span className="cc-count">{description.length}/200</span>
              {errors.description && <span className="cc-error">{errors.description}</span>}
            </div>
            <div className="cc-field">
              <label className="cc-label">性格设定 *</label>
              <textarea className={`cc-textarea ${errors.personality ? 'cc-input--error' : ''}`} placeholder="描述它的性格特点，比如：温柔、幽默、严谨..."
                value={personality} onChange={e => { setPersonality(e.target.value); clearError('personality') }} rows={3} maxLength={500} />
              {errors.personality && <span className="cc-error">{errors.personality}</span>}
            </div>
          </div>
          <button className="pixel-btn cc-next-btn" onClick={goStep3}>NEXT ▶</button>
        </div>
      )}

      {/* Step 3: Details & create */}
      {step === 3 && (
        <div className="cc-step">
          <h2 className="cc-step-title">个性化设置</h2>
          <div className="cc-form">
            <div className="cc-field">
              <label className="cc-label">说话风格 <span className="cc-opt">(选填)</span></label>
              <input className="cc-input" placeholder="比如：喜欢用颜文字、说话简短有力..." value={speakingStyle} onChange={e => setSpeakingStyle(e.target.value)} maxLength={100} />
            </div>
            <div className="cc-field">
              <label className="cc-label">口头禅 <span className="cc-opt">(选填)</span></label>
              <input className="cc-input" placeholder="它经常挂在嘴边的一句话" value={catchphrase} onChange={e => setCatchphrase(e.target.value)} maxLength={50} />
            </div>
            <div className="cc-field">
              <label className="cc-label">标签 <span className="cc-opt">(逗号分隔)</span></label>
              <input className="cc-input" placeholder="编程, Debug, 全栈" value={tags} onChange={e => setTags(e.target.value)} maxLength={100} />
            </div>
            <div className="cc-field">
              <label className="cc-label">开场白 <span className="cc-opt">(选填)</span></label>
              <textarea className="cc-textarea" placeholder="用户第一次跟它聊天时，它会说什么？" value={greeting} onChange={e => setGreeting(e.target.value)} rows={2} maxLength={200} />
            </div>
            <div className="cc-field">
              <label className="cc-label">定价</label>
              <div className="cc-price-row">
                <span className="cc-price-coin" />
                <input className="cc-input cc-price-input" type="number" placeholder="0" value={price} onChange={e => setPrice(e.target.value)} min={0} />
                <span className="cc-price-unit">/ 次 (0 = 免费)</span>
              </div>
            </div>
          </div>

          {/* Preview */}
          <div className="cc-preview pixel-window">
            <div className="pixel-window-title">PREVIEW</div>
            <div className="cc-preview-body">
              <div className="cc-preview-avatar">
                <CatSprite catId={name || 'preview'} size={4} />
              </div>
              <div className="cc-preview-info">
                <div className="cc-preview-name-row">
                  <span className="cc-preview-name">{name || '未命名'}</span>
                  <span className={`pixel-tag pixel-tag--${catType}`}>{catType === 'local' ? 'LOCAL' : 'CLOUD'}</span>
                </div>
                <p className="cc-preview-desc">{description || '还没有简介...'}</p>
                {catchphrase && <p className="cc-preview-quote">「{catchphrase}」</p>}
              </div>
            </div>
          </div>

          <button className="pixel-btn cc-create-btn" disabled={loading} onClick={handleCreate}>
            {loading ? '...' : '★ CREATE CAT ★'}
          </button>
        </div>
      )}
    </div>
  )
}
