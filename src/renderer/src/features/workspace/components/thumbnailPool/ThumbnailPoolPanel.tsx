/**
 * 缩略图池面板
 *
 * 画廊式网格布局，支持筛选、上传和预览。
 */

import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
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
import { fetchFile } from '@/features/spec/api/fs'
import { orpc } from '@/lib/orpcQuery'
import { FS_BASE_KEYS } from '@shared/constants'
import { EMPTY_THUMBNAILS, useThumbnailPoolStore } from '@/features/workspace/state/thumbnailPoolStore'
import { EMPTY_TOPICS, useTopicPoolStore } from '@/features/workspace/state/topicPoolStore'
import type { Thumbnail, ThumbnailStatus, Topic } from '@/features/workspace/types'
import { ThumbnailGrid } from './ThumbnailGrid'
import { UploadDialog } from './UploadDialog'
import { parseThumbnailMDX, generateThumbnailMDX } from '@/features/workspace/utils/topicParser'
import { useFsTreeQuery } from '@/features/spec/api/hooks'
import type { FsTreeNode } from '@/shared/orpc/schemas'

export interface ThumbnailPoolPanelProps {
  projectId: string
}

const STATUS_FILTERS: Array<{ value: ThumbnailStatus | 'all'; label: string }> = [
  { value: 'all', label: '全部' },
  { value: 'draft', label: '草稿' },
  { value: 'candidate', label: '候选中' },
  { value: 'selected', label: '已选用' },
  { value: 'archived', label: '已归档' }
]

export function ThumbnailPoolPanel({ projectId }: ThumbnailPoolPanelProps) {
  // 缩略图 store
  const ensureThumbnailPool = useThumbnailPoolStore((s) => s.ensure)
  const setThumbnailPoolLoading = useThumbnailPoolStore((s) => s.setLoading)
  const applyLoadedThumbnails = useThumbnailPoolStore((s) => s.applyLoadedThumbnails)

  const thumbnails = useThumbnailPoolStore((s) =>
    projectId ? (s.projects[projectId]?.thumbnails ?? EMPTY_THUMBNAILS) : EMPTY_THUMBNAILS
  )
  const loading = useThumbnailPoolStore((s) =>
    projectId ? (s.projects[projectId]?.loading ?? true) : true
  )

  // 选题 store (用于获取选题列表)
  const ensureTopicPool = useTopicPoolStore((s) => s.ensure)
  const topics = useTopicPoolStore((s) =>
    projectId ? (s.projects[projectId]?.topics ?? EMPTY_TOPICS) : EMPTY_TOPICS
  )

  const lastProjectIdRef = useRef<string | null>(null)
  const thumbnailFilesRef = useRef<string[]>([])

  // 筛选状态
  const [statusFilter, setStatusFilter] = useState<ThumbnailStatus | 'all'>('all')
  const [selectedTopicId, setSelectedTopicId] = useState<string | undefined>(undefined)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [previewImage, setPreviewImage] = useState<Thumbnail | null>(null)

  // 获取 .rantnote 目录树
  const thumbnailTreeQuery = useFsTreeQuery({
    base: FS_BASE_KEYS.RANTNOTE,
    depth: 2,
    projectId,
    enabled: !!projectId
  })

  // 从目录树中提取 thumbnail 文件
  const thumbnailFilesList = useMemo(() => {
    const root = thumbnailTreeQuery.data as FsTreeNode | null
    if (!root?.children) return []

    const thumbnailDir = root.children.find(
      (child) => child?.dir && (child.name === 'thumbnail' || child.path?.endsWith('/thumbnail'))
    )
    if (!thumbnailDir?.children) return []

    const collectMdxFiles = (node: FsTreeNode): string[] => {
      const mdxFiles: string[] = []

      if (!node.dir && node.name?.endsWith('.mdx')) {
        mdxFiles.push(node.path || node.name)
      } else if (node.dir && node.children) {
        for (const child of node.children) {
          mdxFiles.push(...collectMdxFiles(child))
        }
      }

      return mdxFiles
    }

    return collectMdxFiles(thumbnailDir)
  }, [thumbnailTreeQuery.data])

  // 生成稳定的文件列表 key，避免引用抖动
  const thumbnailFilesKey = useMemo(() => {
    if (!projectId) return ''
    return thumbnailFilesList.slice().sort().join('\n')
  }, [projectId, thumbnailFilesList])

  // 更新 ref 保持最新值
  useEffect(() => {
    thumbnailFilesRef.current = thumbnailFilesList
  }, [thumbnailFilesList])

  // 初始化 store
  useEffect(() => {
    if (projectId) {
      ensureThumbnailPool(projectId)
      ensureTopicPool(projectId)
    }
  }, [projectId, ensureThumbnailPool, ensureTopicPool])

  // 加载缩略图数据
  const loadThumbnails = useCallback(async () => {
    if (!projectId) return

    setThumbnailPoolLoading(projectId, true)

    try {
      const thumbnails: Thumbnail[] = []
      const files = thumbnailFilesRef.current

      // 读取每个 .mdx 文件
      for (const relativePath of files) {
        try {
          const { content } = await fetchFile({
            base: FS_BASE_KEYS.RANTNOTE,
            path: relativePath,
            projectId
          })

          const parsed = parseThumbnailMDX(relativePath, content)
          if (parsed) {
            thumbnails.push(parsed)
          }
        } catch (err) {
          console.error(`Failed to parse thumbnail file ${relativePath}:`, err)
        }
      }

      applyLoadedThumbnails(projectId, thumbnails)
    } catch (error) {
      console.error('Failed to load thumbnails:', error)
      toast.error('加载缩略图失败')
    } finally {
      setThumbnailPoolLoading(projectId, false)
    }
  }, [projectId, setThumbnailPoolLoading, applyLoadedThumbnails])

  // 首次/文件列表变化时加载缩略图
  useEffect(() => {
    if (!projectId) return

    if (!thumbnailFilesKey) {
      applyLoadedThumbnails(projectId, [])
      setThumbnailPoolLoading(projectId, false)
      lastProjectIdRef.current = projectId
      return
    }

    void loadThumbnails()
  }, [projectId, thumbnailFilesKey, loadThumbnails, applyLoadedThumbnails, setThumbnailPoolLoading])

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
      if (!projectId) return

      try {
        const imagesPath = 'thumbnail/images'

        for (const file of files) {
          // 生成唯一文件名
          const timestamp = Date.now()
          const ext = file.name.split('.').pop() || 'png'
          const fileName = `${timestamp}-${file.name.slice(0, -ext.length - 1)}.${ext}`
          const imagePath = `${imagesPath}/${fileName}`

          // 读取文件为 ArrayBuffer
          const buffer = await file.arrayBuffer()
          const uint8Array = new Uint8Array(buffer)

          // 写入图片文件
          await orpc.fs.write.call({
            base: FS_BASE_KEYS.RANTNOTE,
            path: imagePath,
            content: uint8Array,
            projectId
          })

          // 创建缩略图元数据文件
          const timestamp2 = Date.now()
          const thumbnailId = `thumbnail/${timestamp2}-${fileName}.mdx`
          const metadata = generateThumbnailMDX({
            imagePath: `.rantnote/${imagePath}`,
            topicId: topicId || '',
            status: 'draft'
          })

          await orpc.fs.write.call({
            base: FS_BASE_KEYS.RANTNOTE,
            path: thumbnailId,
            content: metadata,
            projectId
          })
        }

        toast.success(`已上传 ${files.length} 个缩略图`)
        loadThumbnails()
      } catch (error) {
        console.error('Failed to upload thumbnails:', error)
        toast.error('上传缩略图失败')
      }
    },
    [projectId, loadThumbnails]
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
          <UploadDialog topics={topics} onUpload={handleUpload} />
          <Button
            variant="ghost"
            size="sm"
            onClick={loadThumbnails}
            disabled={loading}
            className="gap-2"
          >
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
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
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as ThumbnailStatus | 'all')}>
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
        <Select value={selectedTopicId || "all"} onValueChange={(v) => setSelectedTopicId(v === "all" ? undefined : v)}>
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
            <span className="text-sm text-muted-foreground">
              已选择 {selectedIds.size} 项
            </span>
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
          className="fixed inset-0 bg-black/80 flex items-center justify-center z-50"
          onClick={() => setPreviewImage(null)}
        >
          <div className="max-w-4xl max-h-[90vh] p-4" onClick={(e) => e.stopPropagation()}>
            {/* TODO: 显示大图预览 */}
            <p className="text-white text-center">
              {previewImage.title || '缩略图预览'}
            </p>
            <p className="text-white/60 text-sm text-center">
              {previewImage.imagePath}
            </p>
          </div>
          <button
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
