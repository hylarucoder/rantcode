/**
 * TopicCard - 选题卡片组件
 *
 * 使用通用 SortableCard 组件，提供选题特有的内容渲染。
 */

import { Image, Tag, Edit } from 'lucide-react'

import type { Topic, TopicStatus } from '@/features/workspace/types'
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

import { TOPIC_COLUMNS, SOURCE_CONFIG, STATUS_TRANSITIONS } from './constants'

// ─────────────────────────────────────────────────────────────────────────────
// Status Transitions (for BoardProvider)
// ─────────────────────────────────────────────────────────────────────────────

export const topicStatusConfig = createStatusTransitions<TopicStatus>(STATUS_TRANSITIONS)

// Re-export columns for BoardProvider
export const topicColumns: ColumnConfig<TopicStatus>[] = TOPIC_COLUMNS

// ─────────────────────────────────────────────────────────────────────────────
// Topic Card Content
// ─────────────────────────────────────────────────────────────────────────────

interface TopicCardContentProps {
  topic: Topic
  isOverlay?: boolean
}

/**
 * 选题卡片内容 - 渲染选题特有的元信息
 */
function TopicCardContent({ topic, isOverlay }: TopicCardContentProps) {
  const ctx = useBoardContext<Topic & BoardItem, TopicStatus>()

  return (
    <>
      {/* 标题 - 可点击打开聊天 */}
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation()
          if (!isOverlay && ctx) {
            ctx.callbacks.onPrimaryAction(topic)
          }
        }}
        className={cn(
          'text-sm font-medium leading-snug text-left w-full block line-clamp-2',
          !isOverlay &&
            'hover:text-primary hover:underline underline-offset-2 cursor-pointer transition-colors'
        )}
      >
        {topic.title}
      </button>

      {/* 描述 */}
      {topic.description && (
        <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{topic.description}</p>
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
          <span className="text-[10px] text-muted-foreground">置信度 {topic.confidence}%</span>
        )}

        {/* 缩略图数量 */}
        {topic.thumbnailIds && topic.thumbnailIds.length > 0 && (
          <span className="flex items-center gap-0.5 text-[10px] text-muted-foreground">
            <Image className="h-2.5 w-2.5" />
            {topic.thumbnailIds.length}
          </span>
        )}

        {/* 标签数量 */}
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
            <span className="text-[10px] text-muted-foreground">+{topic.tags.length - 3}</span>
          )}
        </div>
      )}
    </>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────────────────

export interface TopicCardProps {
  topic: Topic
  isOverlay?: boolean
}

/**
 * 可排序的选题卡片
 */
export function SortableTopicCard({ topic, isOverlay }: TopicCardProps) {
  const ctx = useBoardContext<Topic & BoardItem, TopicStatus>()

  return (
    <SortableCard
      item={topic}
      isOverlay={isOverlay}
      onCardClick={() => ctx?.callbacks.onPrimaryAction(topic)}
    >
      <TopicCardContent topic={topic} isOverlay={isOverlay} />
    </SortableCard>
  )
}

/**
 * 选题卡片预览（用于 DragOverlay）
 */
export function TopicCardOverlay({ topic }: { topic: Topic }) {
  return (
    <CardOverlay item={topic}>
      <TopicCardContent topic={topic} isOverlay />
    </CardOverlay>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Menu Actions Factory
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 创建选题卡片的菜单动作
 */
export function createTopicMenuActions(options: {
  onEdit: (topic: Topic) => void
  onManageThumbnails?: (topic: Topic) => void
}): BoardMenuAction<Topic>[] {
  const actions: BoardMenuAction<Topic>[] = [
    {
      id: 'edit',
      label: '编辑',
      icon: Edit,
      onClick: (topic) => options.onEdit(topic)
    }
  ]

  if (options.onManageThumbnails) {
    actions.push({
      id: 'manage-thumbnails',
      label: '管理缩略图',
      icon: Image,
      onClick: (topic) => options.onManageThumbnails!(topic)
    })
  }

  return actions
}

/**
 * 创建选题卡片的回调
 */
export function createTopicCallbacks(options: {
  onChat: (topic: Topic) => void
  onStatusChange: (topic: Topic, newStatus: TopicStatus) => void
  onDelete: (topic: Topic) => void
}): BoardCallbacks<Topic> {
  return {
    onPrimaryAction: options.onChat,
    onStatusChange: options.onStatusChange,
    onDelete: options.onDelete
  }
}
