/**
 * TaskCard - 任务卡片组件
 *
 * 使用通用 SortableCard 组件，提供任务特有的内容渲染。
 */

import { ExternalLink } from 'lucide-react'

import { type Task, type TaskStatus } from '@shared/schemas/task'
import { getFileName } from '@shared/utils/path'
import {
  SortableCard,
  CardOverlay,
  useBoardContext,
  type BoardItem,
  type BoardCallbacks,
  type BoardMenuAction,
  type ColumnConfig,
  createStatusTransitions
} from '@/components/board'
import { cn } from '@/lib/utils'

import { TASK_COLUMNS, PRIORITY_CONFIG, TASK_STATUS_TRANSITIONS } from './constants'

// ─────────────────────────────────────────────────────────────────────────────
// Status Transitions (for BoardProvider)
// ─────────────────────────────────────────────────────────────────────────────

export const taskStatusConfig = createStatusTransitions<TaskStatus>(TASK_STATUS_TRANSITIONS)

// Re-export columns for BoardProvider
export const taskColumns: ColumnConfig<TaskStatus>[] = TASK_COLUMNS

// ─────────────────────────────────────────────────────────────────────────────
// Task Card Content
// ─────────────────────────────────────────────────────────────────────────────

interface TaskCardContentProps {
  task: Task
  isOverlay?: boolean
}

/**
 * 任务卡片内容 - 渲染任务特有的元信息
 */
function TaskCardContent({ task, isOverlay }: TaskCardContentProps) {
  const ctx = useBoardContext<Task & BoardItem, TaskStatus>()

  return (
    <>
      {/* 标题 - 可点击打开文件 */}
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation()
          if (!isOverlay && ctx) {
            ctx.callbacks.onPrimaryAction(task)
          }
        }}
        className={cn(
          'text-sm font-medium leading-snug text-left w-full block line-clamp-2',
          !isOverlay &&
            'hover:text-primary hover:underline underline-offset-2 cursor-pointer transition-colors'
        )}
      >
        {task.title}
      </button>

      {/* 元信息 */}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {/* 项目名称 */}
        {task.projectName && (
          <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-secondary-foreground">
            {task.projectName}
          </span>
        )}

        {/* 优先级 */}
        {task.priority && PRIORITY_CONFIG[task.priority] && (
          <span
            className={cn(
              'rounded px-1.5 py-0.5 text-[10px] font-medium',
              PRIORITY_CONFIG[task.priority].color
            )}
          >
            {PRIORITY_CONFIG[task.priority].label}
          </span>
        )}

        {/* 负责人 */}
        {task.owner && <span className="text-[10px] text-muted-foreground">{task.owner}</span>}

        {/* 文件名 */}
        <span className="text-[10px] text-muted-foreground truncate max-w-[120px]">
          {getFileName(task.id)}
        </span>
      </div>
    </>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────────────────

export interface TaskCardProps {
  task: Task
  isOverlay?: boolean
}

/**
 * 可排序的任务卡片
 */
export function SortableTaskCard({ task, isOverlay }: TaskCardProps) {
  return (
    <SortableCard item={task} isOverlay={isOverlay}>
      <TaskCardContent task={task} isOverlay={isOverlay} />
    </SortableCard>
  )
}

/**
 * 任务卡片预览（用于 DragOverlay）
 */
export function TaskCardOverlay({ task }: { task: Task }) {
  return (
    <CardOverlay item={task}>
      <TaskCardContent task={task} isOverlay />
    </CardOverlay>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Menu Actions Factory
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 创建任务卡片的菜单动作
 */
export function createTaskMenuActions(options: {
  onOpenFile: (filePath: string) => void
  onChatWithFile?: (filePath: string) => void
}): BoardMenuAction<Task>[] {
  const actions: BoardMenuAction<Task>[] = [
    {
      id: 'open-file',
      label: '打开文件',
      icon: ExternalLink,
      onClick: (task) => options.onOpenFile(task.id)
    }
  ]

  if (options.onChatWithFile) {
    actions.push({
      id: 'chat-with-file',
      label: 'AI 聊天',
      icon: ExternalLink,
      onClick: (task) => options.onChatWithFile!(task.id)
    })
  }

  return actions
}

/**
 * 创建任务卡片的回调
 */
export function createTaskCallbacks(options: {
  onOpenFile: (filePath: string) => void
  onStatusChange: (task: Task, newStatus: TaskStatus) => void
  onDelete?: (task: Task) => void
}): BoardCallbacks<Task> {
  return {
    onPrimaryAction: (task) => options.onOpenFile(task.id),
    onStatusChange: options.onStatusChange,
    onDelete: options.onDelete
  }
}
