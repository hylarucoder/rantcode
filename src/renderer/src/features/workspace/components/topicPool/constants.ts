import { Lightbulb, CheckCircle, Calendar, Video, Check } from 'lucide-react'
import type { TopicStatus } from '@/features/workspace/types'

// 选题状态列配置
export const TOPIC_COLUMNS: {
  id: TopicStatus
  label: string
  color: string
  icon: typeof Lightbulb
}[] = [
  {
    id: 'idea',
    label: '💡 想法',
    color: 'bg-blue-500',
    icon: Lightbulb
  },
  {
    id: 'validated',
    label: '✓ 已验证',
    color: 'bg-cyan-500',
    icon: CheckCircle
  },
  {
    id: 'scheduled',
    label: '📅 已排期',
    color: 'bg-yellow-500',
    icon: Calendar
  },
  {
    id: 'in-progress',
    label: '🎬 制作中',
    color: 'bg-orange-500',
    icon: Video
  },
  {
    id: 'published',
    label: '✅ 已发布',
    color: 'bg-green-500',
    icon: Check
  }
  // archived 列不显示在主看板中
]

// 选题来源配置
export const SOURCE_CONFIG: Record<
  'inbox' | 'transcript' | 'manual' | 'ai-suggested',
  { label: string; color: string }
> = {
  inbox: { label: '收件箱', color: 'bg-purple-500/20 text-purple-600 dark:text-purple-400' },
  transcript: { label: '转录稿', color: 'bg-indigo-500/20 text-indigo-600 dark:text-indigo-400' },
  manual: { label: '手动', color: 'bg-slate-500/20 text-slate-600 dark:text-slate-400' },
  'ai-suggested': { label: 'AI推荐', color: 'bg-pink-500/20 text-pink-600 dark:text-pink-400' }
}

// 状态转换规则：哪些状态可以转换到哪些状态
export const STATUS_TRANSITIONS: Record<TopicStatus, TopicStatus[]> = {
  idea: ['validated', 'archived'],
  validated: ['scheduled', 'idea', 'archived'],
  scheduled: ['in-progress', 'validated', 'archived'],
  'in-progress': ['published', 'scheduled', 'archived'],
  published: ['archived'],
  archived: ['idea'] // 可复活
}

// 检查是否可以转换状态
export function canTransitionTo(from: TopicStatus, to: TopicStatus): boolean {
  return STATUS_TRANSITIONS[from]?.includes(to) ?? false
}
