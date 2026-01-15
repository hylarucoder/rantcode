/**
 * SortableCard - 通用可排序卡片外壳
 *
 * 封装 @dnd-kit/sortable 逻辑、拖拽占位符、卡片外壳、拖拽手柄和下拉菜单。
 * 通过 children 渲染业务特有内容。
 */

import type { ReactNode } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical } from 'lucide-react'

import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import type { BoardItem } from './types'
import { CardDropdownMenu } from './CardDropdownMenu'

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export interface SortableCardProps<T extends BoardItem> {
  /** 数据项 */
  item: T
  /** 是否在 DragOverlay 中 */
  isOverlay?: boolean
  /** 是否将 listeners 应用到整个卡片（而非仅 GripVertical） */
  dragEntireCard?: boolean
  /** 卡片点击事件（用于整卡点击场景） */
  onCardClick?: () => void
  /** 业务内容渲染 */
  children: ReactNode
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

export function SortableCard<T extends BoardItem>({
  item,
  isOverlay,
  dragEntireCard,
  onCardClick,
  children
}: SortableCardProps<T>) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition
  }

  // 拖拽时显示占位符
  // 使用普通 div 而非 motion.div，避免 layout 动画 + ref 回调引发无限循环
  // 参考: rantflow/design/006-react-render-stability.mdx
  if (isDragging) {
    return (
      <div
        ref={setNodeRef}
        style={style}
        className="pointer-events-none h-[100px] rounded-lg border-2 border-dashed border-primary/30 bg-primary/5 opacity-0"
      />
    )
  }

  // 整卡拖拽时，listeners 放在外层 div；否则只放在 GripVertical
  const cardListeners = dragEntireCard ? listeners : undefined
  const gripListeners = dragEntireCard ? undefined : listeners

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...cardListeners}>
      <Card
        className={cn(
          'group rounded-lg border-border/50 bg-card p-3 shadow-sm',
          'hover:border-border hover:shadow-md',
          'select-none',
          dragEntireCard && 'cursor-grab touch-none active:cursor-grabbing',
          isOverlay && 'shadow-2xl cursor-grabbing border-primary/50'
        )}
        onClick={onCardClick}
      >
        <div className="flex items-start gap-2">
          {/* 拖拽手柄 */}
          <div
            {...gripListeners}
            className={cn(
              'mt-0.5 shrink-0 cursor-grab touch-none',
              'text-muted-foreground/50 opacity-0 transition-opacity group-hover:opacity-100',
              isOverlay && 'opacity-100 cursor-grabbing'
            )}
          >
            <GripVertical className="h-4 w-4" />
          </div>

          {/* 业务内容 */}
          <div className="min-w-0 flex-1">{children}</div>

          {/* 更多操作菜单 - overlay 模式下不显示 */}
          {!isOverlay && <CardDropdownMenu item={item} />}
        </div>
      </Card>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Overlay Wrapper
// ─────────────────────────────────────────────────────────────────────────────

export interface CardOverlayProps<T extends BoardItem> {
  item: T
  children: ReactNode
}

/**
 * 用于 DragOverlay 的卡片包装器
 *
 * 不使用 useSortable，直接渲染静态卡片样式
 */
export function CardOverlay<T extends BoardItem>({ children }: CardOverlayProps<T>) {
  return (
    <Card
      className={cn(
        'group rounded-lg border-border/50 bg-card p-3 shadow-sm',
        'select-none',
        'shadow-2xl cursor-grabbing border-primary/50'
      )}
    >
      <div className="flex items-start gap-2">
        <div className="mt-0.5 shrink-0 text-muted-foreground/50 opacity-100 cursor-grabbing">
          <GripVertical className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </Card>
  )
}
