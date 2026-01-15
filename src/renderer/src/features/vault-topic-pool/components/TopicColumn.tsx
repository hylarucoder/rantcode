/**
 * 选题池列组件
 *
 * 基于 BoardColumn 通用组件实现，专门用于选题池看板。
 */

import type { Topic } from '@/features/workspace/types'
import { BoardColumn } from '@/components/layout/BoardColumn'
import { TOPIC_COLUMNS } from './constants'
import { SortableTopicCard } from './TopicCard'

type TopicColumnId = 'idea' | 'validated' | 'scheduled' | 'in-progress' | 'published'

interface Props {
  columnId: TopicColumnId
  topics: Topic[]
  activeId: string | null
}

export function TopicColumn({ columnId, topics, activeId }: Props) {
  const columnConfig = TOPIC_COLUMNS.find((c) => c.id === columnId)

  if (!columnConfig) {
    return null
  }

  return (
    <BoardColumn
      columnId={columnId}
      items={topics}
      activeId={activeId}
      columnConfig={columnConfig}
      renderCard={(topic) => <SortableTopicCard key={topic.id} topic={topic} />}
    />
  )
}
