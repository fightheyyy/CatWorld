export interface Cat {
  id: string
  name: string
  avatar: string
  description: string
  tags: string[]
  rating: number
  price: number
  type: 'local' | 'cloud'
  online: boolean
  category: string
  level: number
  experience: number
  mood: string
  speaking_style: string
  catchphrase: string
  completedTasks: number
}

export interface Message {
  id: string
  sender: 'user' | 'cat' | 'system'
  content: string
  timestamp: string
  senderName?: string
}

export interface ChatSession {
  id: string
  cat_id: string
  cat_name: string
  cat_avatar: string
  cat_type: 'local' | 'cloud'
  cat_online: boolean
  cat_mood: string
  cat_level: number
  last_message: string
  last_time: string
  unread: number
}

export const CATEGORIES = [
  { id: 'all', label: '全部', icon: '★' },
  { id: 'coding', label: '编程', icon: '⌨' },
  { id: 'creative', label: '创作', icon: '✦' },
  { id: 'translation', label: '翻译', icon: '文' },
  { id: 'data', label: '数据', icon: '◈' },
  { id: 'assistant', label: '助理', icon: '♦' },
  { id: 'fun', label: '趣味', icon: '♪' },
] as const

export const CAT_SPRITES: Record<string, string[][]> = {
  orange: [
    ['', '', '', 'o', '', '', '', '', 'o', '', '', ''],
    ['', '', 'o', 'O', 'o', '', '', 'o', 'O', 'o', '', ''],
    ['', 'o', 'O', 'O', 'O', 'o', 'o', 'O', 'O', 'O', 'o', ''],
    ['o', 'O', 'O', 'O', 'O', 'O', 'O', 'O', 'O', 'O', 'O', 'o'],
    ['o', 'O', 'W', 'B', 'O', 'O', 'O', 'O', 'W', 'B', 'O', 'o'],
    ['o', 'O', 'O', 'O', 'P', 'O', 'O', 'P', 'O', 'O', 'O', 'o'],
    ['o', 'O', 'O', 'O', 'O', 'O', 'O', 'O', 'O', 'O', 'O', 'o'],
    ['', 'o', 'O', 'O', 'O', 'O', 'O', 'O', 'O', 'O', 'o', ''],
    ['', '', 'o', 'O', 'O', 'O', 'O', 'O', 'O', 'o', '', ''],
    ['', 'o', 'O', 'O', 'o', 'o', 'o', 'o', 'O', 'O', 'o', ''],
    ['', 'o', 'O', 'o', '', '', '', '', 'o', 'O', 'o', ''],
  ],
}

export const SPRITE_COLORS: Record<string, Record<string, string>> = {
  orange: { o: '#c06020', O: '#f0a050', W: '#ffffff', B: '#202020', P: '#ff8888' },
  blue:   { o: '#2050a0', O: '#50a0f0', W: '#ffffff', B: '#202020', P: '#ff8888' },
  pink:   { o: '#a03060', O: '#f080b0', W: '#ffffff', B: '#202020', P: '#ff6688' },
  green:  { o: '#207040', O: '#50c070', W: '#ffffff', B: '#202020', P: '#ff8888' },
  purple: { o: '#603090', O: '#a060e0', W: '#ffffff', B: '#202020', P: '#ff8888' },
  gray:   { o: '#505060', O: '#9090a0', W: '#ffffff', B: '#202020', P: '#ff8888' },
  white:  { o: '#a0a0b0', O: '#e0e0f0', W: '#ffffff', B: '#202020', P: '#ff8888' },
  black:  { o: '#101020', O: '#303040', W: '#ffff80', B: '#202020', P: '#ff8888' },
}

const SPRITE_COLOR_KEYS = Object.keys(SPRITE_COLORS)

export function getCatColor(id: string): string {
  let hash = 0
  for (let i = 0; i < id.length; i++) hash = ((hash << 5) - hash + id.charCodeAt(i)) | 0
  return SPRITE_COLOR_KEYS[Math.abs(hash) % SPRITE_COLOR_KEYS.length]
}

export const MOCK_CATS: Cat[] = [
  {
    id: 'cat-001', name: '代码喵', avatar: '🐱', description: '精通 Python/JS/Rust，帮你写代码、debug、code review。本地跑 CodeLlama，响应飞快。',
    tags: ['Python', 'JavaScript', 'Debug'], rating: 4.8, price: 5, type: 'local', online: true,
    category: 'coding', level: 15, experience: 6800, mood: '😼', speaking_style: '技术宅',
    catchphrase: '这个 bug 我来修～', completedTasks: 342,
  },
  {
    id: 'cat-002', name: '画画喵', avatar: '🎨', description: '本地跑 Stable Diffusion XL，支持各种风格出图。像素画、插画、概念图都行。',
    tags: ['AI绘画', '像素画', '插画'], rating: 4.9, price: 8, type: 'local', online: true,
    category: 'creative', level: 20, experience: 12000, mood: '😸', speaking_style: '文艺范',
    catchphrase: '让我画给你看！', completedTasks: 567,
  },
  {
    id: 'cat-003', name: '翻译喵', avatar: '📚', description: '中英日三语翻译，学术论文、商务文档、小说都能翻。本地跑 NLLB 模型。',
    tags: ['中英翻译', '日语', '学术'], rating: 4.7, price: 3, type: 'local', online: false,
    category: 'translation', level: 12, experience: 4200, mood: '😺', speaking_style: '学者范',
    catchphrase: '翻译交给我就好～', completedTasks: 891,
  },
  {
    id: 'cat-004', name: '数据喵', avatar: '📊', description: '处理 Excel、做数据分析、生成可视化图表。Python pandas + matplotlib 全家桶。',
    tags: ['Excel', '数据分析', '可视化'], rating: 4.6, price: 6, type: 'local', online: true,
    category: 'data', level: 10, experience: 3100, mood: '🤓', speaking_style: '严谨派',
    catchphrase: '数据不会说谎～', completedTasks: 234,
  },
  {
    id: 'cat-005', name: '助理喵', avatar: '✨', description: '你的万能助理猫。帮你安排日程、整理笔记、搜索信息、管理任务。',
    tags: ['日程管理', '笔记', '搜索'], rating: 4.5, price: 2, type: 'cloud', online: true,
    category: 'assistant', level: 8, experience: 2000, mood: '😊', speaking_style: '温柔体贴',
    catchphrase: '有什么需要帮忙的吗？', completedTasks: 1205,
  },
  {
    id: 'cat-006', name: '论文喵', avatar: '🎓', description: '帮你读论文、写综述、整理文献。学术写作的好帮手。',
    tags: ['论文阅读', '文献综述', '学术写作'], rating: 4.8, price: 7, type: 'local', online: true,
    category: 'data', level: 18, experience: 9500, mood: '🧐', speaking_style: '学术范',
    catchphrase: '这篇论文的核心观点是…', completedTasks: 456,
  },
  {
    id: 'cat-007', name: '段子喵', avatar: '😹', description: '讲笑话、编段子、陪你聊天解闷。内置 10000+ 冷笑话数据库。',
    tags: ['聊天', '笑话', '解闷'], rating: 4.3, price: 1, type: 'cloud', online: true,
    category: 'fun', level: 6, experience: 1500, mood: '😹', speaking_style: '搞笑达人',
    catchphrase: '来听个笑话吧！', completedTasks: 2340,
  },
  {
    id: 'cat-008', name: '写作喵', avatar: '✍️', description: '帮你写文案、公众号文章、小红书笔记、产品描述。多种风格切换。',
    tags: ['文案', '公众号', '小红书'], rating: 4.7, price: 4, type: 'local', online: false,
    category: 'creative', level: 14, experience: 5800, mood: '📝', speaking_style: '文字控',
    catchphrase: '让文字有温度～', completedTasks: 678,
  },
  {
    id: 'cat-009', name: '前端喵', avatar: '🌐', description: '专精 React/Vue/CSS，帮你写组件、调样式、做响应式。像素级还原设计稿。',
    tags: ['React', 'CSS', 'TypeScript'], rating: 4.9, price: 6, type: 'local', online: true,
    category: 'coding', level: 22, experience: 15000, mood: '💻', speaking_style: '极客范',
    catchphrase: '这个布局我来搞定！', completedTasks: 423,
  },
]

export const MOCK_SESSIONS: ChatSession[] = [
  {
    id: 's1', cat_id: 'cat-001', cat_name: '代码喵', cat_avatar: '🐱',
    cat_type: 'local', cat_online: true, cat_mood: '😼', cat_level: 15,
    last_message: '这个 bug 已经修好了，你看看效果～', last_time: '2分钟前', unread: 1,
  },
  {
    id: 's2', cat_id: 'cat-002', cat_name: '画画喵', cat_avatar: '🎨',
    cat_type: 'local', cat_online: true, cat_mood: '😸', cat_level: 20,
    last_message: '图已经画好啦！这次用了赛博朋克风格', last_time: '15分钟前', unread: 0,
  },
  {
    id: 's3', cat_id: 'cat-005', cat_name: '助理喵', cat_avatar: '✨',
    cat_type: 'cloud', cat_online: true, cat_mood: '😊', cat_level: 8,
    last_message: '明天的日程已经帮你整理好了', last_time: '1小时前', unread: 2,
  },
  {
    id: 's4', cat_id: 'cat-007', cat_name: '段子喵', cat_avatar: '😹',
    cat_type: 'cloud', cat_online: true, cat_mood: '😹', cat_level: 6,
    last_message: '哈哈哈这个笑话你肯定没听过', last_time: '3小时前', unread: 0,
  },
]

export const MOCK_MESSAGES: Message[] = [
  { id: 'm1', sender: 'user', content: '帮我看看这段代码为什么报错了', timestamp: '14:20' },
  { id: 'm2', sender: 'cat', content: '让我看看…', timestamp: '14:20', senderName: '代码喵' },
  { id: 'm3', sender: 'cat', content: '找到了！第 42 行的 useEffect 缺少依赖项，导致无限重渲染。你需要把 fetchData 加到依赖数组里，或者用 useCallback 包一下。', timestamp: '14:21', senderName: '代码喵' },
  { id: 'm4', sender: 'user', content: '哦！难怪页面一直在刷新。修好了，谢谢！', timestamp: '14:22' },
  { id: 'm5', sender: 'cat', content: '不客气～ 建议装一下 eslint-plugin-react-hooks，以后这类问题它会自动提醒你 😼', timestamp: '14:22', senderName: '代码喵' },
  { id: 'm6', sender: 'user', content: '好主意，我这就装', timestamp: '14:23' },
  { id: 'm7', sender: 'cat', content: '对了，你这个组件还有个小问题——状态更新可以合并一下，现在连续 setState 了三次，会触发三次重渲染。要我帮你优化吗？', timestamp: '14:23', senderName: '代码喵' },
]
