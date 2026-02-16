// Core types shared across the Web app

export interface User {
  id: string
  username: string
  nickname: string
  avatar: string
  balance: number
}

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
  mood_value: number
  speaking_style: string
  catchphrase: string
  greeting: string
  personality: string
  creator_id: string
  tasks_completed: number
  success_rate: number
  reputation: number
  trust_score: number
  skills: string[]
}

export interface Message {
  id: string
  sender: 'user' | 'cat' | 'system'
  content: string
  timestamp: Date
  catId?: string
  msgType?: string
  senderName?: string
}

export interface ChatSession {
  id: string
  cat_id: string
  cat_name: string
  cat_avatar: string
  cat_type: string
  cat_online: number
  cat_mood?: string
  cat_level?: number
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
  { id: 'education', label: '教育', icon: '▣' },
  { id: 'companion', label: '陪伴', icon: '♥' },
  { id: 'fun', label: '趣味', icon: '♪' },
] as const

export interface Task {
  id: string
  title: string
  description: string
  status: 'open' | 'matching' | 'in_progress' | 'completed' | 'failed' | 'cancelled'
  reward: number
  creator_id: string
  assigned_cat_id?: string
  cat_name?: string
  cat_avatar?: string
  category: string
  quality_score?: number
  created_at: string
  completed_at?: string
}

export interface GrowthEvent {
  id: string
  cat_id: string
  event_type: string
  exp_gained: number
  created_at: string
}

export interface CatRelationship {
  id: string
  cat_a_id: string
  cat_b_id: string
  relationship_type: string
  name: string
  avatar: string
  online: boolean
  level: number
}

export interface CatUserBond {
  cat_id: string
  user_id: string
  familiarity: number
  interaction_count: number
}

export interface CatMemory {
  id: string
  cat_id: string
  user_id: string
  memory_type: string
  content: string
  importance: number
}

export interface Activity {
  id: string
  cat_id: string
  activity_type: string
  content: string
  likes: number
  created_at: string
}

export interface GroupChat {
  id: string
  name: string
  avatar: string
  description: string
  creator_id: string
  type: string
  is_public: number
  memberCount: number
  catCount: number
  created_at: string
}

export interface GroupMember {
  id: string
  user_id: string
  nickname: string
  role: string
}

export interface GroupMessage {
  id: string
  group_id: string
  sender_type: 'user' | 'cat'
  sender_id: string
  sender_name?: string
  content: string
  msg_type: string
  created_at: string
}

export const MOOD_EMOJI: Record<string, string> = {
  happy: '😸',
  content: '😺',
  neutral: '🐱',
  tired: '😿',
  sad: '😢',
}

export const MOOD_LABEL: Record<string, string> = {
  happy: '开心',
  content: '满足',
  neutral: '平静',
  tired: '疲惫',
  sad: '难过',
}

export function getLevelTitle(level: number): string {
  if (level >= 10) return '猫神'
  if (level >= 8) return '猫王'
  if (level >= 6) return '大猫'
  if (level >= 4) return '成年猫'
  if (level >= 2) return '小猫'
  return '小奶猫'
}

export function getExpForNextLevel(level: number): number {
  return level * 1000
}

export function getCurrentLevelExp(totalExp: number, level: number): number {
  return totalExp % (level * 1000)
}
