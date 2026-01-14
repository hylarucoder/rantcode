/**
 * 缩略图池面板
 *
 * 画廊式网格布局，支持筛选、上传和预览。
 * 使用 TanStack Query 作为数据 Source of Truth。
 */

import { useState, useMemo, useCallback } from 'react'
import { RefreshCw, Filter } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { toast } from 'sonner'
import { useTopicPoolStore, selectProjectTopics } from '@/features/vault-topic-pool'
import type { Thumbnail, ThumbnailStatus } from '@/features/workspace/types'
import { ThumbnailGrid } from './ThumbnailGrid'
import { UploadDialog } from './UploadDialog'
import { useActiveVaultId } from '@/hooks/useActiveVault'
import { useThumbnailsQuery, useUploadThumbnailMutation } from '@/hooks'

export interface ThumbnailPoolPanelProps {
  // No vaultId prop needed - auto-consumed from Context
}

const STATUS_FILTERS: Array<{ value: ThumbnailStatus | 'all'; label: string }> = [
  { value: 'all', label: '全部' },
  { value: 'draft', label: '草稿' },
  { value: 'candidate', label: '候选中' },
  { value: 'selected', label: '已选用' },
  { value: 'archived', label: '已归档' }
]

export function ThumbnailPoolPanel(_props: ThumbnailPoolPanelProps) {
  const vaultId = useActiveVaultId()

  // TanStack Query for thumbnails (Source of Truth)
  const { thumbnails, isLoading, refetch } = useThumbnailsQuery(vaultId)
  const uploadMutation = useUploadThumbnailMutation(vaultId)

  // 选题 store (用于获取选题列表) - TODO: migrate to Query as well
  const topics = useTopicPoolStore(selectProjectTopics(vaultId))

  // Local UI state
  const [statusFilter, setStatusFilter] = useState<ThumbnailStatus | 'all'>('all')
  const [selectedTopicId, setSelectedTopicId] = useState<string | undefined>(undefined)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [previewImage, setPreviewImage] = useState<Thumbnail | null>(null)

  // 筛选后的缩略图
  const filteredThumbnails = useMemo(() => {
    return thumbnails.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false
      if (selectedTopicId !== undefined && t.topicId !== selectedTopicId) return false
      return true
    })
  }, [thumbnails, statusFilter, selectedTopicId])

  // 获取选题标题
  const getTopicTitle = useCallback(
    (topicId: string) => {
      return topics.find((t) => t.id === topicId)?.title
    },
    [topics]
  )

  // 处理上传
  const handleUpload = useCallback(
    async (files: File[], topicId: string) => {
      try {
        for (const file of files) {
          await uploadMutation.mutateAsync({ file, topicId })
        }
        toast.success(`已上传 ${files.length} 个缩略图`)
      } catch (error) {
        // Error is handled in the mutation
        console.error('Upload failed:', error)
      }
    },
    [uploadMutation]
  )

  // 处理预览
  const handlePreview = useCallback((thumbnail: Thumbnail) => {
    setPreviewImage(thumbnail)
  }, [])

  // 处理选择
  const handleSelect = useCallback((thumbnail: Thumbnail) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(thumbnail.id)) {
        next.delete(thumbnail.id)
      } else {
        next.add(thumbnail.id)
      }
      return next
    })
  }, [])

  // 清除选择
  const clearSelection = useCallback(() => {
    setSelectedIds(new Set())
  }, [])

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h2 className="text-sm font-semibold">缩略图池</h2>
        <div className="flex items-center gap-2">
          <UploadDialog
            topics={topics}
            onUpload={(files, topicId) => void handleUpload(files, topicId)}
          />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void refetch()}
            disabled={isLoading}
            className="gap-2"
          >
            <RefreshCw className={cn('h-4 w-4', isLoading && 'animate-spin')} />
            刷新
          </Button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex items-center gap-3 border-b px-4 py-2">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">筛选:</span>
        </div>

        {/* 状态筛选 */}
        <Select
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as ThumbnailStatus | 'all')}
        >
          <SelectTrigger className="w-32 h-8">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_FILTERS.map((filter) => (
              <SelectItem key={filter.value} value={filter.value}>
                {filter.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* 选题筛选 */}
        <Select
          value={selectedTopicId || 'all'}
          onValueChange={(v) => setSelectedTopicId(v === 'all' ? undefined : v)}
        >
          <SelectTrigger className="w-48 h-8">
            <SelectValue placeholder="全部选题" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部选题</SelectItem>
            {topics.map((topic) => (
              <SelectItem key={topic.id} value={topic.id}>
                {topic.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* 选择状态 */}
        {selectedIds.size > 0 && (
          <div className="ml-auto flex items-center gap-2">
            <span className="text-sm text-muted-foreground">已选择 {selectedIds.size} 项</span>
            <Button variant="ghost" size="sm" onClick={clearSelection}>
              清除
            </Button>
          </div>
        )}
      </div>

      {/* Grid */}
      <div className="flex-1 overflow-auto p-4">
        {filteredThumbnails.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <p className="text-muted-foreground">
                {thumbnails.length === 0 ? '暂无缩略图' : '没有符合条件的缩略图'}
              </p>
            </div>
          </div>
        ) : (
          <ThumbnailGrid
            thumbnails={filteredThumbnails}
            selectedIds={selectedIds}
            onSelect={handleSelect}
            onPreview={handlePreview}
            getTopicTitle={getTopicTitle}
          />
        )}
      </div>

      {/* Preview Modal */}
      {previewImage && (
        <div
          role="button"
          tabIndex={0}
          className="fixed inset-0 bg-black/80 flex items-center justify-center z-50"
          onClick={() => setPreviewImage(null)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ' || event.key === 'Escape') {
              event.preventDefault()
              setPreviewImage(null)
            }
          }}
        >
          <div
            role="presentation"
            tabIndex={-1}
            className="max-w-4xl max-h-[90vh] p-4"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(event) => {
              event.stopPropagation()
            }}
          >
            {/* TODO: 显示大图预览 */}
            <p className="text-white text-center">{previewImage.title || '缩略图预览'}</p>
            <p className="text-white/60 text-sm text-center">{previewImage.imagePath}</p>
          </div>
          <button
            type="button"
            className="absolute top-4 right-4 text-white hover:text-gray-300"
            onClick={() => setPreviewImage(null)}
          >
            ✕
          </button>
        </div>
      )}
    </div>
  )
}
