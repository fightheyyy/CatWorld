// ============ Core Types ============

export interface Cat {
  id: string;
  name: string;
  avatar: string;
  description: string;
  tags: string[];
  rating: number;
  users?: number;
  price: number;
  creator?: string;
  creator_id: string;
  personality: string;
  greeting: string;
  category: string;
  featured?: boolean;
  type: 'local' | 'cloud';
  online: boolean;
  responseTime?: string;
  response_time?: string;
  tasksCompleted?: number;
  tasks_completed?: number;
  successRate?: number;
  success_rate?: number;
  // Growth
  experience: number;
  level: number;
  skills: string[];
  // Personality
  mood: string;
  mood_value: number;
  speaking_style: string;
  catchphrase: string;
  // Social
  reputation: number;
  trust_score: number;
  friends?: CatRelationship[];
  growthLog?: GrowthEvent[];
  activities?: Activity[];
}

export interface Message {
  id: string;
  sender: 'user' | 'cat' | 'system';
  content: string;
  timestamp: Date;
  catId?: string;
  msgType?: string;
  taskData?: TaskMessage;
  senderName?: string;
  senderAvatar?: string;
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
  status: 'open' | 'matching' | 'in_progress' | 'completed' | 'failed' | 'cancelled';
  reward: number;
  creator_id: string;
  creator_name?: string;
  assigned_cat_id?: string;
  cat_name?: string;
  cat_avatar?: string;
  category: string;
  quality_score?: number;
  created_at: string;
  completed_at?: string;
}

export interface ChatSession {
  id: string;
  user_id: string;
  cat_id: string;
  cat_name: string;
  cat_avatar: string;
  cat_type: string;
  cat_online: number;
  cat_mood?: string;
  cat_level?: number;
  last_message: string;
  last_time: string;
  unread: number;
}

export interface GrowthEvent {
  id: string;
  cat_id: string;
  event_type: string;
  exp_gained: number;
  details: string;
  created_at: string;
}

export interface CatRelationship {
  id: string;
  cat_a_id: string;
  cat_b_id: string;
  relationship_type: string;
  affinity: number;
  collab_count: number;
  name: string;
  avatar: string;
  online: boolean;
  level: number;
  mood: string;
}

export interface CatUserBond {
  cat_id: string;
  user_id: string;
  familiarity: number;
  affection: number;
  interaction_count: number;
  nickname_for_user?: string;
}

export interface CatMemory {
  id: string;
  cat_id: string;
  user_id?: string;
  memory_type: string;
  content: string;
  importance: number;
  created_at: string;
}

export interface GroupChat {
  id: string;
  name: string;
  avatar: string;
  description: string;
  creator_id: string;
  type: string;
  is_public: number;
  memberCount?: number;
  catCount?: number;
  created_at: string;
}

export interface GroupMember {
  id: string;
  group_id: string;
  user_id: string;
  role: string;
  nickname: string;
  avatar: string;
}

export interface GroupCat {
  id: string;
  group_id: string;
  cat_id: string;
  role: string;
  auto_respond: number;
  name: string;
  avatar: string;
  online: boolean;
  type: string;
  level: number;
  mood: string;
}

export interface Activity {
  id: string;
  cat_id: string;
  cat_name: string;
  cat_avatar: string;
  cat_level: number;
  activity_type: string;
  content: string;
  metadata: string;
  likes: number;
  created_at: string;
}

// ============ Constants ============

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

export const MOOD_EMOJI: Record<string, string> = {
  happy: '😸',
  content: '😺',
  neutral: '🐱',
  tired: '😿',
  sad: '😢',
};

export const MOOD_LABEL: Record<string, string> = {
  happy: '开心',
  content: '满足',
  neutral: '平静',
  tired: '疲惫',
  sad: '低落',
};

export const LEVEL_TITLES: Record<number, string> = {
  1: '小奶猫',
  2: '学徒猫',
  3: '见习猫',
  4: '熟练猫',
  5: '专家猫',
  6: '大师猫',
  7: '传说猫',
  8: '神话猫',
  9: '创世猫',
  10: '猫神',
};

export function getLevelTitle(level: number): string {
  if (level >= 10) return LEVEL_TITLES[10];
  return LEVEL_TITLES[level] || `Lv.${level}`;
}

export function getExpForNextLevel(level: number): number {
  return (level + 1) * 100;
}

export function getCurrentLevelExp(experience: number, level: number): number {
  let used = 0;
  for (let i = 1; i < level; i++) used += i * 100;
  return experience - used;
}
