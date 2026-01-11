import { Circle, Clock, AlertCircle, CheckCircle2, Pause } from 'lucide-react'
import type { TaskStatus } from '@shared/schemas/task'

// 任务状态列配置
export const TASK_COLUMNS: {
  id: TaskStatus
  label: string
  color: string
  icon: typeof Circle
}[] = [
  {
    id: 'backlog',
    label: '待办事项',
    color: 'bg-slate-500',
    icon: Circle
  },
  {
    id: 'todo',
    label: '准备开始',
    color: 'bg-violet-500',
    icon: Circle
  },
  {
    id: 'doing',
    label: '进行中',
    color: 'bg-blue-500',
    icon: Clock
  },
  {
    id: 'in-review',
    label: '审核中',
    color: 'bg-amber-500',
    icon: AlertCircle
  },
  {
    id: 'done',
    label: '已完成',
    color: 'bg-emerald-500',
    icon: CheckCircle2
  },
  {
    id: 'canceled',
    label: '已取消',
    color: 'bg-red-500/50',
    icon: Pause
  }
]

// 优先级配置（保持与选题池相同的风格）
export const PRIORITY_CONFIG: Record<'P0' | 'P1' | 'P2', { label: string; color: string }> = {
  P0: { label: 'P0', color: 'bg-red-500/20 text-red-600 dark:text-red-400' },
  P1: { label: 'P1', color: 'bg-amber-500/20 text-amber-600 dark:text-amber-400' },
  P2: { label: 'P2', color: 'bg-slate-500/20 text-slate-600 dark:text-slate-400' }
}

// 状态转换规则
export const TASK_STATUS_TRANSITIONS: Record<TaskStatus, TaskStatus[]> = {
  backlog: ['todo', 'canceled'],
  todo: ['doing', 'backlog', 'canceled'],
  doing: ['in-review', 'todo', 'canceled'],
  'in-review': ['done', 'doing', 'canceled'],
  done: [],
  canceled: ['backlog'] // 可复活
}

// 检查是否可以转换状态
export function canTransitionTaskStatus(from: TaskStatus, to: TaskStatus): boolean {
  return TASK_STATUS_TRANSITIONS[from]?.includes(to) ?? false
}
