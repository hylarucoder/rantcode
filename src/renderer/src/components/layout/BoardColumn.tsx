/**
 * 通用看板列组件
 *
 * 抽象自 KanbanColumn 和 TopicColumn 的共同逻辑。
 * 使用泛型支持不同的数据类型（Task、Topic 等）。
 */

import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { motion } from 'motion/react'

import { cn } from '@/lib/utils'

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export interface ColumnConfig {
  id: string
  label: string
  color: string
}

export interface BoardColumnProps<T extends { id: string }> {
  /** 列 ID，用于拖放标识 */
  columnId: string
  /** 列中的数据项 */
  items: T[]
  /** 当前拖拽中的项 ID */
  activeId: string | null
  /** 列配置（标签、颜色等） */
  columnConfig: ColumnConfig
  /** 渲染单个卡片的函数 */
  renderCard: (item: T, isDragging: boolean) => React.ReactNode
  /** 空状态时拖放提示文本 */
  dropHintText?: string
  /** 空状态时的默认文本 */
  emptyText?: string
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

export function BoardColumn<T extends { id: string }>({
  columnId,
  items,
  activeId,
  columnConfig,
  renderCard,
  dropHintText = '拖放到这里',
  emptyText = '空'
}: BoardColumnProps<T>) {
  const itemIds = items.map((item) => item.id)

  // 使列本身成为可放置目标
  const { setNodeRef: setDroppableRef, isOver } = useDroppable({
    id: `column-${columnId}`,
    data: { type: 'column', status: columnId }
  })

  return (
    <div
      ref={setDroppableRef}
      className={cn(
        'flex w-72 min-w-[288px] flex-col rounded-lg bg-muted/30 transition-colors',
        isOver && activeId && 'ring-2 ring-primary/50 ring-inset'
      )}
    >
      {/* Column Header */}
      <div className="flex items-center gap-2 px-3 py-2.5">
        <span className={cn('h-2 w-2 rounded-full', columnConfig.color)} />
        <span className="text-sm font-medium">{columnConfig.label}</span>
        <motion.span
          key={items.length}
          className="ml-auto rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground"
        >
          {items.length}
        </motion.span>
      </div>

      {/* Items */}
      <SortableContext items={itemIds} strategy={verticalListSortingStrategy}>
        <div
          className={cn(
            'flex flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2 min-h-[100px] rounded-b-lg transition-colors',
            isOver && activeId && 'bg-primary/5'
          )}
        >
          {items.map((item) => renderCard(item, activeId === item.id))}

          {/* Empty column placeholder */}
          {items.length === 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className={cn(
                'flex flex-1 min-h-[80px] items-center justify-center rounded-lg border-2 border-dashed transition-colors',
                isOver && activeId ? 'border-primary/50 bg-primary/5' : 'border-border/50'
              )}
            >
              <span className="text-xs text-muted-foreground">
                {activeId ? dropHintText : emptyText}
              </span>
            </motion.div>
          )}
        </div>
      </SortableContext>
    </div>
  )
}
