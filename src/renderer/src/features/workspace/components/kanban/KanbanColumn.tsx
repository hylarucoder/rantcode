/**
 * 可放置的看板列组件
 * 重构版本：与 TopicColumn 保持一致的UI风格
 */

import { memo, useMemo } from 'react'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { useDroppable } from '@dnd-kit/core'
import { motion, AnimatePresence } from 'motion/react'
import { cn } from '@/lib/utils'
import { type Task } from './types'
import { TASK_COLUMNS } from './constants'
import { SortableTaskCard } from './TaskCard'

interface KanbanColumnProps {
  columnId: 'backlog' | 'todo' | 'doing' | 'in-review' | 'done' | 'canceled'
  tasks: Task[]
  activeId: string | null
  onOpenFile: (filePath: string) => void
  onChatWithFile?: (filePath: string) => void
  onStatusChange: (task: Task, newStatus: any) => void
  onDelete?: (task: Task) => void
  t?: (key: string) => string
}

export const KanbanColumn = memo(function KanbanColumn({
  columnId,
  tasks,
  activeId,
  onOpenFile,
  onChatWithFile,
  onStatusChange,
  onDelete,
  t
}: KanbanColumnProps) {
  const taskIds = useMemo(() => tasks.map((t) => t.id), [tasks])

  // 获取列配置
  const columnConfig = TASK_COLUMNS.find((c) => c.id === columnId)

  if (!columnConfig) {
    return null
  }

  // 使列本身成为可放置目标
  const { setNodeRef: setDroppableRef, isOver } = useDroppable({
    id: `column-${columnId}`,
    data: { type: 'column', status: columnId }
  })

  return (
    <motion.div
      ref={setDroppableRef}
      layout
      className={cn(
        'flex w-72 min-w-[288px] flex-col rounded-lg bg-muted/30 transition-colors',
        isOver && activeId && 'ring-2 ring-primary/50 ring-inset'
      )}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
    >
      {/* Column Header */}
      <div className="flex items-center gap-2 px-3 py-2.5">
        <span className={cn('h-2 w-2 rounded-full', columnConfig.color)} />
        <span className="text-sm font-medium">{columnConfig.label}</span>
        <motion.span
          key={tasks.length}
          className="ml-auto rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground"
        >
          {tasks.length}
        </motion.span>
      </div>

      {/* Tasks */}
      <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
        <div
          className={cn(
            'flex flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2 min-h-[100px] rounded-b-lg transition-colors',
            isOver && activeId && 'bg-primary/5'
          )}
        >
          <AnimatePresence mode="popLayout">
            {tasks.map((task) => (
              <motion.div
                key={task.id}
                layout
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{
                  layout: { type: 'spring', stiffness: 300, damping: 30 },
                  opacity: { duration: 0.15 }
                }}
              >
                <SortableTaskCard
                  task={task}
                  isDragging={activeId === task.id}
                  onOpenFile={onOpenFile}
                  onChatWithFile={onChatWithFile}
                  onStatusChange={onStatusChange}
                  onDelete={onDelete}
                  t={t}
                />
              </motion.div>
            ))}
          </AnimatePresence>

          {/* Empty column placeholder */}
          {tasks.length === 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className={cn(
                'flex flex-1 min-h-[80px] items-center justify-center rounded-lg border-2 border-dashed transition-colors',
                isOver && activeId ? 'border-primary/50 bg-primary/5' : 'border-border/50'
              )}
            >
              <span className="text-xs text-muted-foreground">
                {activeId ? '拖放到这里' : '空'}
              </span>
            </motion.div>
          )}
        </div>
      </SortableContext>
    </motion.div>
  )
})
