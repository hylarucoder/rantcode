/**
 * 可排序的任务卡片组件
 * 重构版本：与 TopicCard 保持一致的UI风格
 */

import { memo } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { motion } from 'motion/react'
import { MoreHorizontal, GripVertical, ExternalLink } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { type Task, type TaskStatus } from './types'
import { TASK_COLUMNS, PRIORITY_CONFIG, canTransitionTaskStatus } from './constants'
import { useKanbanContext } from './KanbanContext'

export interface TaskCardProps {
  task: Task
  isDragging?: boolean
  isOverlay?: boolean
  onOpenFile?: (filePath: string) => void
  onChatWithFile?: (filePath: string) => void
  onStatusChange?: (task: Task, newStatus: TaskStatus) => void
  onDelete?: (task: Task) => void
  t?: (key: string, options?: Record<string, string>) => string
}

export const SortableTaskCard = memo(function SortableTaskCard({
  task,
  isDragging,
  isOverlay,
  onOpenFile: propOnOpenFile,
  onChatWithFile: propOnChatWithFile,
  onStatusChange: propOnStatusChange,
  onDelete: propOnDelete,
  t: _t
}: TaskCardProps) {
  // 从 context 读取回调，如果没有 prop 提供的话（向后兼容 TaskCardOverlay）
  // context 可能为 null（TaskCardOverlay 不在 Provider 内）
  const context = useKanbanContext()
  const onOpenFile = propOnOpenFile ?? context?.onOpenFile ?? (() => {})
  const onChatWithFile = propOnChatWithFile ?? context?.onChatWithFile
  const onStatusChange = propOnStatusChange ?? context?.onStatusChange ?? (() => {})
  const onDelete = propOnDelete ?? context?.onDelete
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging: isSortableDragging
  } = useSortable({
    id: task.id
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition
  }

  // 拖拽时显示占位符
  if (isSortableDragging) {
    return (
      <motion.div
        ref={setNodeRef}
        style={style}
        layout
        transition={{ layout: { duration: 0 } }}
        className="pointer-events-none h-[100px] rounded-lg border-2 border-dashed border-primary/30 bg-primary/5 opacity-0"
      />
    )
  }

  // 获取状态配置
  const _statusConfig = TASK_COLUMNS.find((c) => c.id === task.status)

  return (
    <Card
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={cn(
        'group rounded-lg border-border/50 bg-card p-3 shadow-sm',
        'hover:border-border hover:shadow-md',
        'select-none',
        'cursor-grab touch-none active:cursor-grabbing',
        isDragging && 'ring-2 ring-primary/50 shadow-lg',
        isOverlay && 'shadow-2xl cursor-grabbing border-primary/50'
      )}
    >
      <div className="flex items-start gap-2">
        <div
          className={cn(
            'mt-0.5 shrink-0 cursor-grab touch-none',
            'text-muted-foreground/50 opacity-0 transition-opacity group-hover:opacity-100',
            isOverlay && 'opacity-100 cursor-grabbing'
          )}
        >
          <GripVertical className="h-4 w-4" />
        </div>

        <div className="min-w-0 flex-1">
          {/* 标题 - 可点击打开文件 */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation()
            }}
            onClick={(e) => {
              e.stopPropagation()
              if (!isOverlay) {
                onOpenFile(task.filePath)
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
            {task.owner && (
              <span className="text-[10px] text-muted-foreground">
                {task.owner}
              </span>
            )}

            {/* 文件名 */}
            <span className="text-[10px] text-muted-foreground truncate max-w-[120px]">
              {task.filePath.split('/').pop()}
            </span>
          </div>
        </div>

        {/* 更多操作菜单 */}
        {!isOverlay && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
                onPointerDown={(e) => {
                  e.stopPropagation()
                }}
                onClick={(e) => {
                  e.stopPropagation()
                }}
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem onClick={() => onOpenFile(task.filePath)}>
                <ExternalLink className="mr-2 h-3.5 w-3.5" />
                打开文件
              </DropdownMenuItem>

              {onChatWithFile && (
                <DropdownMenuItem onClick={() => onChatWithFile(task.filePath)}>
                  <ExternalLink className="mr-2 h-3.5 w-3.5" />
                  AI 聊天
                </DropdownMenuItem>
              )}

              <DropdownMenuSeparator />

              {TASK_COLUMNS.filter((c) => c.id !== task.status).map((c) => (
                <DropdownMenuItem
                  key={c.id}
                  onClick={() => onStatusChange(task, c.id)}
                  disabled={!canTransitionTaskStatus(task.status, c.id)}
                >
                  <span className={cn('mr-2 h-2 w-2 rounded-full', c.color)} />
                  {c.label}
                </DropdownMenuItem>
              ))}

              {onDelete && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => onDelete(task)}
                    className="text-destructive focus:text-destructive"
                  >
                    删除
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </Card>
  )
})

/**
 * 任务卡片预览（用于 DragOverlay）
 */
export function TaskCardOverlay({ task, t }: { task: Task; t?: (key: string) => string }) {
  return (
    <SortableTaskCard
      task={task}
      isOverlay
      onOpenFile={() => {}}
      onStatusChange={() => {}}
      onDelete={undefined}
      t={t}
    />
  )
}
