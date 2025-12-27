/**
 * 缩略图网格组件
 */

import { memo } from 'react'
import type { Thumbnail, ThumbnailStatus } from '@/features/workspace/types'
import { ThumbnailCard } from './ThumbnailCard'

export interface ThumbnailGridProps {
  thumbnails: Thumbnail[]
  selectedIds?: Set<string>
  onSelect?: (thumbnail: Thumbnail) => void
  onPreview?: (thumbnail: Thumbnail) => void
  getTopicTitle?: (topicId: string) => string | undefined
}

export const ThumbnailGrid = memo(function ThumbnailGrid({
  thumbnails,
  selectedIds = new Set(),
  onSelect,
  onPreview,
  getTopicTitle
}: ThumbnailGridProps) {
  if (thumbnails.length === 0) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <p className="text-muted-foreground">暂无缩略图</p>
        </div>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
      {thumbnails.map((thumbnail) => (
        <ThumbnailCard
          key={thumbnail.id}
          thumbnail={thumbnail}
          isSelected={selectedIds.has(thumbnail.id)}
          onClick={() => onPreview?.(thumbnail)}
          onToggleSelect={() => onSelect?.(thumbnail)}
          topicTitle={getTopicTitle?.(thumbnail.topicId)}
        />
      ))}
    </div>
  )
})
