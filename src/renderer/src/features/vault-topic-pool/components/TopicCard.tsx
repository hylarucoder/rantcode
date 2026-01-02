/**
 * 可排序的选题卡片组件
 */

import { memo } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

import { MoreHorizontal, GripVertical, Image, Tag } from 'lucide-react'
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
import type { Topic, TopicStatus } from '@/features/workspace/types'
import { TOPIC_COLUMNS, SOURCE_CONFIG } from './constants'

export interface TopicCardProps {
  topic: Topic
  isDragging?: boolean
  isOverlay?: boolean
  onEdit: (topic: Topic) => void
  onDelete: (topic: Topic) => void
  onStatusChange: (topic: Topic, newStatus: TopicStatus) => void
  onManageThumbnails?: (topic: Topic) => void
  onChat?: (topic: Topic) => void
}

export const SortableTopicCard = memo(function SortableTopicCard({
  topic,
  isDragging,
  isOverlay,
  onEdit,
  onDelete,
  onStatusChange,
  onManageThumbnails,
  onChat
}: TopicCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging: isSortableDragging
  } = useSortable({
    id: topic.id
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition
  }

  // 拖拽时显示占位符
  // 使用普通 div 而非 motion.div，避免 layout 动画 + ref 回调引发无限循环
  // 参考: rantflow/design/006-react-render-stability.mdx
  if (isSortableDragging) {
    return (
      <div
        ref={setNodeRef}
        style={style}
        className="pointer-events-none h-[100px] rounded-lg border-2 border-dashed border-primary/30 bg-primary/5 opacity-0"
      />
    )
  }

  // 获取状态配置
  const _statusConfig = TOPIC_COLUMNS.find((c) => c.id === topic.status)

  return (
    <Card
      ref={setNodeRef}
      style={style}
      {...attributes}
      className={cn(
        'group rounded-lg border-border/50 bg-card p-3 shadow-sm',
        'hover:border-border hover:shadow-md',
        'select-none',
        isDragging && 'ring-2 ring-primary/50 shadow-lg',
        isOverlay && 'shadow-2xl cursor-grabbing border-primary/50'
      )}
      onClick={() => onChat?.(topic)}
    >
      <div className="flex items-start gap-2">
        <div
          {...listeners}
          className={cn(
            'mt-0.5 shrink-0 cursor-grab touch-none',
            'text-muted-foreground/50 opacity-0 transition-opacity group-hover:opacity-100',
            isOverlay && 'opacity-100 cursor-grabbing'
          )}
        >
          <GripVertical className="h-4 w-4" />
        </div>

        <div className="min-w-0 flex-1">
          {/* 标题 */}
          <div className="text-sm font-medium leading-snug line-clamp-2">{topic.title}</div>

          {/* 描述 */}
          {topic.description && (
            <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
              {topic.description}
            </p>
          )}

          {/* 元信息 */}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {/* 来源 */}
            {topic.sourceType && SOURCE_CONFIG[topic.sourceType] && (
              <span
                className={cn(
                  'rounded px-1.5 py-0.5 text-[10px] font-medium',
                  SOURCE_CONFIG[topic.sourceType].color
                )}
              >
                {SOURCE_CONFIG[topic.sourceType].label}
              </span>
            )}

            {/* 置信度 */}
            {topic.confidence !== undefined && topic.confidence > 0 && (
              <span className="text-[10px] text-muted-foreground">
                置信度 {topic.confidence}%
              </span>
            )}

            {/* 缩略图数量 */}
            {topic.thumbnailIds && topic.thumbnailIds.length > 0 && (
              <span className="flex items-center gap-0.5 text-[10px] text-muted-foreground">
                <Image className="h-2.5 w-2.5" />
                {topic.thumbnailIds.length}
              </span>
            )}

            {/* 标签 */}
            {topic.tags && topic.tags.length > 0 && (
              <div className="flex items-center gap-1">
                <Tag className="h-2.5 w-2.5 text-muted-foreground" />
                <span className="text-[10px] text-muted-foreground">{topic.tags.length}</span>
              </div>
            )}
          </div>

          {/* 标签显示 */}
          {topic.tags && topic.tags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {topic.tags.slice(0, 3).map((tag) => (
                <span
                  key={tag}
                  className="rounded bg-secondary px-1.5 py-0.5 text-[10px] text-secondary-foreground"
                >
                  {tag}
                </span>
              ))}
              {topic.tags.length > 3 && (
                <span className="text-[10px] text-muted-foreground">
                  +{topic.tags.length - 3}
                </span>
              )}
            </div>
          )}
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
              <DropdownMenuItem onClick={() => onEdit(topic)}>
                <GripVertical className="mr-2 h-3.5 w-3.5" />
                编辑
              </DropdownMenuItem>

              {onManageThumbnails && (
                <DropdownMenuItem onClick={() => onManageThumbnails(topic)}>
                  <Image className="mr-2 h-3.5 w-3.5" />
                  管理缩略图
                </DropdownMenuItem>
              )}

              <DropdownMenuSeparator />

              {TOPIC_COLUMNS.filter((c) => c.id !== topic.status).map((c) => (
                <DropdownMenuItem key={c.id} onClick={() => onStatusChange(topic, c.id)}>
                  <span className={cn('mr-2 h-2 w-2 rounded-full', c.color)} />
                  移动到 {c.label}
                </DropdownMenuItem>
              ))}

              <DropdownMenuSeparator />

              <DropdownMenuItem
                onClick={() => onDelete(topic)}
                className="text-destructive focus:text-destructive"
              >
                删除
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </Card>
  )
})

/**
 * 选题卡片预览（用于 DragOverlay）
 */
export function TopicCardOverlay({ topic }: { topic: Topic }) {
  return (
    <SortableTopicCard
      topic={topic}
      isOverlay
      onEdit={() => { }}
      onDelete={() => { }}
      onStatusChange={() => { }}
      onChat={() => { }}
    />
  )
}
