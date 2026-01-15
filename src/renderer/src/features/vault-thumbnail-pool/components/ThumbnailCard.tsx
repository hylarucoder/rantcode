/**
 * 缩略图卡片组件
 */

import { memo, useEffect, useState } from 'react'

import { Check, Image as ImageIcon } from 'lucide-react'

import { Card } from '@/components/ui/card'
import type { Thumbnail, ThumbnailStatus } from '@/features/workspace/types'
import { useTopicPoolStore, selectProjectTopics } from '@/features/vault-topic-pool'
import { useActiveVaultId } from '@/hooks/useActiveVault'
import { cn } from '@/lib/utils'

interface Props {
  thumbnail: Thumbnail
  isSelected?: boolean
  onClick?: () => void
  onToggleSelect?: () => void
  onStatusChange?: (status: ThumbnailStatus) => void
}

const STATUS_LABELS: Record<ThumbnailStatus, string> = {
  draft: '草稿',
  candidate: '候选中',
  selected: '已选用',
  archived: '已归档'
}

const STATUS_COLORS: Record<ThumbnailStatus, string> = {
  draft: 'bg-slate-500',
  candidate: 'bg-blue-500',
  selected: 'bg-green-500',
  archived: 'bg-gray-400'
}

export const ThumbnailCard = memo(function ThumbnailCard({
  thumbnail,
  isSelected,
  onClick,
  onToggleSelect,
  onStatusChange: _onStatusChange
}: Props) {
  const [imageSrc, setImageSrc] = useState<string | null>(null)
  const [imageError, setImageError] = useState(false)

  // 直接从 store 获取 topic title，消除透传
  const vaultId = useActiveVaultId()
  const topics = useTopicPoolStore(selectProjectTopics(vaultId))
  const topicTitle = topics.find((t) => t.id === thumbnail.topicId)?.title

  // 加载图片
  useEffect(() => {
    // TODO: 使用 Electron API 加载本地图片
    // 目前使用占位符
    setImageSrc(null)
    setImageError(false)
  }, [thumbnail.imagePath])

  function renderImage() {
    const hasValidImage = imageSrc && !imageError
    if (hasValidImage) {
      return (
        <img
          src={imageSrc}
          alt={thumbnail.title || 'Thumbnail'}
          className="w-full h-full object-cover"
          onError={() => setImageError(true)}
        />
      )
    }
    return (
      <div className="w-full h-full bg-muted flex items-center justify-center">
        <ImageIcon className="h-12 w-12 text-muted-foreground/30" />
      </div>
    )
  }

  return (
    <Card
      className={cn(
        'group relative aspect-video overflow-hidden border cursor-pointer transition-all hover:shadow-lg',
        isSelected && 'ring-2 ring-primary'
      )}
      onClick={onClick}
    >
      {/* 图片或占位符 */}
      {renderImage()}

      {/* 悬浮遮罩 */}
      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
        {onToggleSelect && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onToggleSelect()
            }}
            className="px-3 py-1.5 bg-white text-black rounded text-sm font-medium hover:bg-gray-100"
          >
            {isSelected ? '取消选择' : '选择'}
          </button>
        )}
      </div>

      {/* 状态徽章 */}
      <div className="absolute top-2 right-2">
        <span
          className={cn(
            'px-2 py-0.5 rounded text-[10px] font-medium text-white',
            STATUS_COLORS[thumbnail.status]
          )}
        >
          {STATUS_LABELS[thumbnail.status]}
        </span>
      </div>

      {/* 选中指示器 */}
      {isSelected && (
        <div className="absolute top-2 left-2 w-6 h-6 bg-primary rounded-full flex items-center justify-center">
          <Check className="h-4 w-4 text-primary-foreground" />
        </div>
      )}

      {/* 底部信息 */}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-2">
        {thumbnail.title && <p className="text-white text-xs truncate">{thumbnail.title}</p>}
        {topicTitle && <p className="text-white/70 text-[10px] truncate">{topicTitle}</p>}
      </div>
    </Card>
  )
})
