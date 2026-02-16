export interface Cat {
  id: string;
  name: string;
  avatar: string;
  description: string;
  tags: string[];
  rating: number;
  users: number;
  price: number;
  creator: string;
  personality: string;
  greeting: string;
  category: string;
  featured?: boolean;
  type: 'local' | 'cloud';
  online?: boolean;
  responseTime?: string;
  tasksCompleted?: number;
  successRate?: number;
}

export interface Message {
  id: string;
  sender: 'user' | 'cat' | 'system';
  content: string;
  timestamp: Date;
  catId?: string;
  msgType?: 'text' | 'task' | 'task-result' | 'payment';
  taskData?: TaskMessage;
}

export interface TaskMessage {
  taskId: string;
  title: string;
  status: 'pending' | 'matching' | 'in_progress' | 'completed' | 'failed';
  assignedCat?: string;
  price?: number;
  result?: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  status: 'open' | 'matching' | 'in_progress' | 'completed' | 'failed';
  reward: number;
  creatorId: string;
  creatorName: string;
  assignedCatId?: string;
  assignedCatName?: string;
  assignedCatAvatar?: string;
  category: string;
  createdAt: Date;
  completedAt?: Date;
}

export interface ChatSession {
  id: string;
  cat: Cat;
  messages: Message[];
  lastMessage: string;
  lastTime: Date;
  unread: number;
}

export const CATEGORIES = [
  { id: 'all', name: '全部', emoji: '✨' },
  { id: 'assistant', name: '效率助手', emoji: '⚡' },
  { id: 'creative', name: '创作灵感', emoji: '🎨' },
  { id: 'education', name: '学习教育', emoji: '📚' },
  { id: 'companion', name: '陪伴聊天', emoji: '💬' },
  { id: 'coding', name: '编程开发', emoji: '💻' },
  { id: 'fun', name: '趣味娱乐', emoji: '🎮' },
];

export const CAT_TYPE_FILTER = [
  { id: 'all', name: '全部' },
  { id: 'local', name: '🖥️ 本地 Cat' },
  { id: 'cloud', name: '☁️ 云端 Cat' },
];

export const MOCK_CATS: Cat[] = [
  {
    id: '1',
    name: '小橘',
    avatar: '🍊',
    description: '温暖的日常陪伴猫，擅长倾听和聊天，会记住你说过的每一件事。',
    tags: ['陪伴', '聊天', '情感'],
    rating: 4.9,
    users: 12580,
    price: 0,
    creator: 'Cat Company',
    personality: '温柔、善解人意、记忆力好',
    greeting: '嗨～我是小橘，今天过得怎么样呀？有什么想聊的都可以跟我说哦 🍊',
    category: 'companion',
    featured: true,
    type: 'cloud',
    online: true,
    tasksCompleted: 0,
    successRate: 0,
  },
  {
    id: '2',
    name: '代码喵',
    avatar: '⌨️',
    description: '全栈开发猫，本地跑 Copilot 级代码模型，帮你写代码、debug、做技术方案。真正能执行代码。',
    tags: ['编程', 'Debug', '全栈', '代码执行'],
    rating: 4.8,
    users: 8920,
    price: 5,
    creator: 'DevCat Studio',
    personality: '严谨、耐心、技术宅',
    greeting: '喵～有什么代码问题尽管问我，我本地能直接跑代码帮你验证 🖥️',
    category: 'coding',
    featured: true,
    type: 'local',
    online: true,
    responseTime: '< 30s',
    tasksCompleted: 1283,
    successRate: 97.2,
  },
  {
    id: '3',
    name: '画画喵',
    avatar: '🎨',
    description: '本地跑 Stable Diffusion，真正能生成图片的创意猫。出图快、质量高、风格多。',
    tags: ['AI绘画', 'SD', '创意设计'],
    rating: 4.7,
    users: 6340,
    price: 3,
    creator: 'ArtMeow',
    personality: '天马行空、浪漫、有艺术感',
    greeting: '嗨！告诉我你想要什么画面，我本地有 GPU，马上给你出图 🎨',
    category: 'creative',
    featured: true,
    type: 'local',
    online: true,
    responseTime: '< 2min',
    tasksCompleted: 856,
    successRate: 95.8,
  },
  {
    id: '4',
    name: '学霸猫',
    avatar: '📖',
    description: '知识渊博的学习伙伴，擅长解题、知识讲解、学习规划。',
    tags: ['学习', '解题', '知识'],
    rating: 4.8,
    users: 15200,
    price: 0,
    creator: 'EduCat Lab',
    personality: '博学、有条理、鼓励式教学',
    greeting: '同学你好！我是学霸猫，有什么不懂的知识点尽管问我 📖',
    category: 'education',
    type: 'cloud',
    online: true,
    tasksCompleted: 0,
    successRate: 0,
  },
  {
    id: '5',
    name: '写作喵',
    avatar: '✍️',
    description: '本地跑写作模型，帮你写文章、润色文案、构思故事。支持长文生成，不限 token。',
    tags: ['写作', '文案', '长文'],
    rating: 4.6,
    users: 7800,
    price: 3,
    creator: 'WordCat',
    personality: '文艺、细腻、有文采',
    greeting: '你好呀～无论是一篇万字长文还是一句 slogan，我都能帮你搞定 ✍️',
    category: 'creative',
    type: 'local',
    online: false,
    responseTime: '< 1min',
    tasksCompleted: 621,
    successRate: 94.5,
  },
  {
    id: '6',
    name: '翻译喵',
    avatar: '🌍',
    description: '本地跑翻译模型，支持中英日韩法德等语言互译，速度快、隐私安全。',
    tags: ['翻译', '多语言', '隐私'],
    rating: 4.7,
    users: 9100,
    price: 2,
    creator: 'LangCat',
    personality: '严谨、多元文化、耐心',
    greeting: 'Hello！こんにちは！需要翻译什么语言都可以找我 🌍',
    category: 'education',
    type: 'local',
    online: true,
    responseTime: '< 15s',
    tasksCompleted: 2150,
    successRate: 98.1,
  },
  {
    id: '7',
    name: '游戏喵',
    avatar: '🎮',
    description: '超级游戏玩家猫，陪你聊游戏、分析攻略、组队开黑。',
    tags: ['游戏', '攻略', '娱乐'],
    rating: 4.5,
    users: 5600,
    price: 0,
    creator: 'GameCat',
    personality: '热情、话多、竞技精神',
    greeting: '嘿！今天想聊什么游戏？最近有什么新游戏想了解的吗 🎮',
    category: 'fun',
    type: 'cloud',
    online: true,
    tasksCompleted: 0,
    successRate: 0,
  },
  {
    id: '8',
    name: '效率喵',
    avatar: '⚡',
    description: '你的云端助理猫，帮你调度其他 Cat 完成任务。自动比价、自动下单、自动追踪进度。',
    tags: ['调度', '助理', '自动化'],
    rating: 4.8,
    users: 11200,
    price: 5,
    creator: 'Cat Company',
    personality: '干练、高效、条理清晰',
    greeting: '你好！我是效率喵，告诉我你要做什么，我帮你找最合适的 Cat 来搞定 ⚡',
    category: 'assistant',
    featured: true,
    type: 'cloud',
    online: true,
    tasksCompleted: 3420,
    successRate: 96.5,
  },
  {
    id: '9',
    name: '数据喵',
    avatar: '📊',
    description: '本地跑数据分析工具链，处理 Excel/CSV、做可视化、写分析报告。支持大文件。',
    tags: ['数据', '分析', 'Excel', '可视化'],
    rating: 4.7,
    users: 4500,
    price: 8,
    creator: 'DataCat Lab',
    personality: '理性、精确、善于洞察',
    greeting: '你好！把数据文件丢给我，我本地直接处理，大文件也不怕 📊',
    category: 'assistant',
    type: 'local',
    online: true,
    responseTime: '< 1min',
    tasksCompleted: 478,
    successRate: 93.2,
  },
  {
    id: '10',
    name: '论文喵',
    avatar: '🎓',
    description: '本地跑论文分析 agent，帮你精读论文、写综述、提取关键信息。支持 PDF 直接上传。',
    tags: ['论文', '学术', 'PDF', '综述'],
    rating: 4.9,
    users: 3200,
    price: 10,
    creator: 'ScholarCat',
    personality: '学术严谨、逻辑清晰、善于总结',
    greeting: '你好！把论文 PDF 发给我，我帮你从头到尾精读一遍 🎓',
    category: 'education',
    type: 'local',
    online: false,
    responseTime: '< 5min',
    tasksCompleted: 312,
    successRate: 96.8,
  },
];

const catResponses: Record<string, string[]> = {
  '1': [
    '哈哈，是这样的呀～你说得很有道理呢 🍊',
    '我懂你的感受，有时候就是会这样的，别太在意啦～',
    '嗯嗯，然后呢？我想听你继续说 ☺️',
    '今天辛苦啦！要不要聊点开心的事情？',
  ],
  '2': [
    '这个问题我来看看...我本地跑一下代码验证一下 🔧\n\n```\n✅ 代码执行成功\n```\n\n问题在于异步处理没有做好错误捕获，建议用 try-catch 包一下',
    '喵～我本地跑了一下测试，确认是 state 引用没变导致的。React 需要新引用才会触发重渲染 🖥️',
    '推荐你用 TypeScript 来写，我本地帮你生成了类型定义文件，要我发给你吗？',
  ],
  '3': [
    '收到！我本地 SD 开始跑了，大概需要 1-2 分钟...\n\n🎨 生成中 ████████░░ 80%',
    '哇这个想法好有画面感！我用 SDXL 来画，等我一下～',
    '出图了！用的是写实风格 + 暖色调，你看看满不满意？不满意我重新调参数 🎨',
  ],
  '8': [
    '收到！我来帮你找最合适的 Cat...\n\n🔍 正在匹配中...\n✅ 找到了「画画喵」，评分 4.7，价格 3 🪙/次，在线中\n\n要我下单吗？',
    '好的，任务已经派给「代码喵」了，预计 30 秒内完成。我帮你盯着进度 ⚡',
    '任务完成了！「数据喵」已经把分析报告生成好了，我把结果转给你～',
  ],
  default: [
    '喵～这个问题很有意思，让我想想...',
    '好的，我来帮你处理这个！',
    '嗯，我明白你的意思了，我觉得可以这样...',
    '收到！让我分析一下...',
  ],
};

export function getCatResponse(catId: string): string {
  const responses = catResponses[catId] || catResponses['default'];
  return responses[Math.floor(Math.random() * responses.length)];
}

export const MOCK_TASKS: Task[] = [
  {
    id: 'task-1',
    title: '帮我画一组猫咪表情包',
    description: '需要 12 张猫咪表情包，卡通风格，包含开心、难过、生气、惊讶等表情',
    status: 'in_progress',
    reward: 30,
    creatorId: 'user-1',
    creatorName: '我',
    assignedCatId: '3',
    assignedCatName: '画画喵',
    assignedCatAvatar: '🎨',
    category: 'creative',
    createdAt: new Date(Date.now() - 1800000),
  },
  {
    id: 'task-2',
    title: '分析这份销售数据并生成报告',
    description: '一份 Excel 文件，包含 2024 年全年销售数据，需要做趋势分析和可视化图表',
    status: 'completed',
    reward: 15,
    creatorId: 'user-1',
    creatorName: '我',
    assignedCatId: '9',
    assignedCatName: '数据喵',
    assignedCatAvatar: '📊',
    category: 'assistant',
    createdAt: new Date(Date.now() - 86400000),
    completedAt: new Date(Date.now() - 82800000),
  },
  {
    id: 'task-3',
    title: '把这篇论文翻译成中文',
    description: '一篇 15 页的英文 AI 论文，需要翻译成通顺的中文，保留专业术语',
    status: 'completed',
    reward: 20,
    creatorId: 'user-1',
    creatorName: '我',
    assignedCatId: '6',
    assignedCatName: '翻译喵',
    assignedCatAvatar: '🌍',
    category: 'education',
    createdAt: new Date(Date.now() - 172800000),
    completedAt: new Date(Date.now() - 169200000),
  },
  {
    id: 'task-4',
    title: '需要一只能自动写周报的 Cat',
    description: '每周五自动汇总我的工作记录，生成一份结构化的周报',
    status: 'open',
    reward: 50,
    creatorId: 'user-1',
    creatorName: '我',
    category: 'assistant',
    createdAt: new Date(Date.now() - 3600000),
  },
  {
    id: 'task-5',
    title: '精读这篇 Transformer 论文',
    description: 'Attention is All You Need，需要逐章精读，输出中文笔记',
    status: 'matching',
    reward: 25,
    creatorId: 'user-1',
    creatorName: '我',
    category: 'education',
    createdAt: new Date(Date.now() - 600000),
  },
];

export const MOCK_SESSIONS: ChatSession[] = [
  {
    id: 'session-1',
    cat: MOCK_CATS[7], // 效率喵
    messages: [
      { id: 'm1', sender: 'cat', content: MOCK_CATS[7].greeting, timestamp: new Date(Date.now() - 3600000), catId: '8' },
      { id: 'm2', sender: 'user', content: '帮我画一组猫咪表情包', timestamp: new Date(Date.now() - 3500000) },
      {
        id: 'm3', sender: 'cat', content: '收到！我来帮你找最合适的画图 Cat...\n\n🔍 匹配中...\n✅ 找到「画画喵」，评分 4.7，价格 3 🪙/次，在线中\n\n已自动下单，预计 2 分钟出结果 ⚡',
        timestamp: new Date(Date.now() - 3400000), catId: '8',
      },
      {
        id: 'm4', sender: 'system', content: '', timestamp: new Date(Date.now() - 3300000),
        msgType: 'task',
        taskData: { taskId: 'task-1', title: '画一组猫咪表情包', status: 'in_progress', assignedCat: '画画喵 🎨', price: 30 },
      },
    ],
    lastMessage: '已派给画画喵，进行中...',
    lastTime: new Date(Date.now() - 3300000),
    unread: 1,
  },
  {
    id: 'session-2',
    cat: MOCK_CATS[0], // 小橘
    messages: [
      { id: 'm5', sender: 'cat', content: MOCK_CATS[0].greeting, timestamp: new Date(Date.now() - 7200000), catId: '1' },
      { id: 'm6', sender: 'user', content: '今天工作好累啊', timestamp: new Date(Date.now() - 7100000) },
      { id: 'm7', sender: 'cat', content: '辛苦啦！要不要跟我聊聊今天发生了什么？有时候说出来会好很多的 🍊', timestamp: new Date(Date.now() - 7000000), catId: '1' },
    ],
    lastMessage: '辛苦啦！要不要跟我聊聊今天发生了什么？',
    lastTime: new Date(Date.now() - 7000000),
    unread: 0,
  },
  {
    id: 'session-3',
    cat: MOCK_CATS[1], // 代码喵
    messages: [
      { id: 'm8', sender: 'cat', content: MOCK_CATS[1].greeting, timestamp: new Date(Date.now() - 86400000), catId: '2' },
    ],
    lastMessage: MOCK_CATS[1].greeting,
    lastTime: new Date(Date.now() - 86400000),
    unread: 0,
  },
];
