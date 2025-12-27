/**
 * 选题池面板
 *
 * 显示选题看板，支持拖拽排序和状态更新。
 */

import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragEndEvent,
  type DragOverEvent
} from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { RefreshCw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { fetchFile } from '@/features/spec/api/fs'
import { orpc } from '@/lib/orpcQuery'
import { FS_BASE_KEYS } from '@shared/constants'
import { EMPTY_TOPICS, useTopicPoolStore } from '@/features/workspace/state/topicPoolStore'
import type { Topic, TopicStatus } from '@/features/workspace/types'
import { TOPIC_COLUMNS, canTransitionTo } from './constants'
import { TopicColumn } from './TopicColumn'
import { TopicCardOverlay } from './TopicCard'
import { NewTopicDialog } from './NewTopicDialog'
import { EditTopicDialog } from './EditTopicDialog'
import { parseTopicMDX, generateTopicMDX } from '@/features/workspace/utils/topicParser'
import { useFsTreeQuery } from '@/features/spec/api/hooks'
import type { FsTreeNode } from '@/shared/orpc/schemas'

export interface TopicPoolPanelProps {
  projectId: string
  onManageThumbnails?: (topic: Topic) => void
}

function createEmptyTopicsByStatus(): Record<TopicStatus, Topic[]> {
  return {
    idea: [],
    validated: [],
    scheduled: [],
    'in-progress': [],
    published: [],
    archived: []
  }
}

function isTopicStatus(v: unknown): v is TopicStatus {
  return (
    v === 'idea' ||
    v === 'validated' ||
    v === 'scheduled' ||
    v === 'in-progress' ||
    v === 'published' ||
    v === 'archived'
  )
}

export function TopicPoolPanel({ projectId, onManageThumbnails }: TopicPoolPanelProps) {
  // Store 状态
  const ensureTopicPool = useTopicPoolStore((s) => s.ensure)
  const setTopicPoolLoading = useTopicPoolStore((s) => s.setLoading)
  const applyLoadedTopics = useTopicPoolStore((s) => s.applyLoadedTopics)
  const applyTopicStatusLocal = useTopicPoolStore((s) => s.applyTopicStatusLocal)
  const addTopicLocal = useTopicPoolStore((s) => s.addTopicLocal)
  const updateTopicLocal = useTopicPoolStore((s) => s.updateTopicLocal)
  const removeTopicLocal = useTopicPoolStore((s) => s.removeTopicLocal)
  const moveWithinStatus = useTopicPoolStore((s) => s.moveWithinStatus)
  const moveToStatus = useTopicPoolStore((s) => s.moveToStatus)
  const setTopicPoolActiveId = useTopicPoolStore((s) => s.setActiveId)
  const setTopicPoolLastOverId = useTopicPoolStore((s) => s.setLastOverId)

  const topics = useTopicPoolStore((s) =>
    projectId ? (s.projects[projectId]?.topics ?? EMPTY_TOPICS) : EMPTY_TOPICS
  )
  const loading = useTopicPoolStore((s) =>
    projectId ? (s.projects[projectId]?.loading ?? true) : true
  )
  const activeId = useTopicPoolStore((s) =>
    projectId ? (s.projects[projectId]?.activeId ?? null) : null
  )

  const lastProjectIdRef = useRef<string | null>(null)
  const refreshKeyRef = useRef(0)
  const topicFilesRef = useRef<string[]>([])

  // 编辑对话框状态
  const [editingTopic, setEditingTopic] = useState<Topic | null>(null)
  const [editDialogOpen, setEditDialogOpen] = useState(false)

  // DnD 传感器
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8
      }
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates
    })
  )

  // 获取 .rantnote 目录树
  const topicTreeQuery = useFsTreeQuery({
    base: FS_BASE_KEYS.RANTNOTE,
    depth: 2,
    projectId,
    enabled: !!projectId
  })

  // 从目录树中提取 topic 文件
  const topicFiles = useMemo(() => {
    const root = topicTreeQuery.data as FsTreeNode | null
    if (!root?.children) return []

    const topicDir = root.children.find(
      (child) => child?.dir && (child.name === 'topic' || child.path?.endsWith('/topic'))
    )
    if (!topicDir?.children) return []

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

    return collectMdxFiles(topicDir)
  }, [topicTreeQuery.data])

  // 生成稳定的文件列表 key，避免引用抖动
  const topicFilesKey = useMemo(() => {
    if (!projectId) return ''
    return topicFiles.slice().sort().join('\n')
  }, [projectId, topicFiles])

  // 更新 ref 保持最新值
  useEffect(() => {
    topicFilesRef.current = topicFiles
  }, [topicFiles])

  // 初始化 store
  useEffect(() => {
    if (projectId) {
      ensureTopicPool(projectId)
    }
  }, [projectId, ensureTopicPool])

  // 加载选题数据
  const loadTopics = useCallback(async () => {
    if (!projectId) return

    console.log('[TopicPool] Loading topics for project:', projectId)

    setTopicPoolLoading(projectId, true)
    refreshKeyRef.current += 1

    try {
      const topics: Topic[] = []
      const files = topicFilesRef.current

      console.log('[TopicPool] Found MDX files:', files)

      // 读取每个 .mdx 文件
      for (const relativePath of files) {
        try {
          console.log('[TopicPool] Reading file:', relativePath)

          const { content } = await fetchFile({
            base: FS_BASE_KEYS.RANTNOTE,
            path: relativePath,
            projectId
          })

          console.log('[TopicPool] File content:', {
            file: relativePath,
            contentLength: content.length
          })

          const parsed = parseTopicMDX(relativePath, content)
          console.log('[TopicPool] Parsed topic:', parsed)

          if (parsed) {
            topics.push(parsed)
          }
        } catch (err) {
          console.error(`[TopicPool] Failed to parse topic file ${relativePath}:`, err)
        }
      }

      console.log('[TopicPool] Total topics loaded:', topics.length)

      applyLoadedTopics(projectId, topics, { replaceOrder: false })
    } catch (error) {
      console.error('[TopicPool] Failed to load topics:', error)
      toast.error('加载选题失败')
    } finally {
      setTopicPoolLoading(projectId, false)
    }
  }, [projectId, setTopicPoolLoading, applyLoadedTopics])

  // 首次/文件列表变化时加载选题
  useEffect(() => {
    if (!projectId) return
    ensureTopicPool(projectId)

    if (!topicFilesKey) {
      console.log('[TopicPool] No topic files found, clearing topics')
      applyLoadedTopics(projectId, [], { replaceOrder: false })
      setTopicPoolLoading(projectId, false)
      lastProjectIdRef.current = projectId
      return
    }

    console.log('[TopicPool] Files changed, loading topics')
    void loadTopics()
  }, [projectId, topicFilesKey, loadTopics, ensureTopicPool, applyLoadedTopics, setTopicPoolLoading])

  // 按状态分组
  const topicsByStatus = useMemo(() => {
    const groups = createEmptyTopicsByStatus()
    for (const topic of topics) {
      if (isTopicStatus(topic.status)) {
        groups[topic.status].push(topic)
      }
    }
    return groups
  }, [topics])

  // 处理拖拽开始
  const handleDragStart = useCallback(
    (event: DragStartEvent) => {
      const { active } = event
      setTopicPoolActiveId(projectId, active.id as string)
    },
    [projectId, setTopicPoolActiveId]
  )

  // 处理拖拽结束
  const handleDragEnd = useCallback(
    async (event: DragEndEvent) => {
      const { active, over } = event
      setTopicPoolActiveId(projectId, null)
      setTopicPoolLastOverId(projectId, null)

      if (!over) return

      const activeId = active.id as string
      const overId = over.id as string

      // 拖拽到列
      if (overId.startsWith('column-')) {
        const targetStatus = overId.replace('column-', '') as TopicStatus
        const activeTopic = topics.find((t) => t.id === activeId)

        if (!activeTopic || !isTopicStatus(targetStatus)) return

        // 检查状态转换是否合法
        if (!canTransitionTo(activeTopic.status, targetStatus)) {
          toast.error(`无法从 "${activeTopic.status}" 转换到 "${targetStatus}"`)
          return
        }

        // 乐观更新
        applyTopicStatusLocal(projectId, activeId, targetStatus)

        // 持久化到文件
        try {
          const { content } = await fetchFile({
            base: FS_BASE_KEYS.RANTNOTE,
            path: activeTopic.id,
            projectId
          })

          const existingTopic = parseTopicMDX(activeTopic.id, content)
          if (!existingTopic) {
            throw new Error('Failed to parse existing topic')
          }

          const updatedTopic: Topic = {
            ...existingTopic,
            status: targetStatus,
            updatedAt: new Date().toISOString()
          }

          const newContent = generateTopicMDX(updatedTopic)

          await orpc.fs.write.call({
            base: FS_BASE_KEYS.RANTNOTE,
            path: activeTopic.id,
            content: newContent,
            projectId
          })

          toast.success('状态已更新')
        } catch (error) {
          console.error('Failed to update topic status:', error)
          toast.error('更新状态失败')
          // 回滚状态
          applyTopicStatusLocal(projectId, activeId, activeTopic.status)
        }
        return
      }

      // 拖拽到卡片
      const overTopic = topics.find((t) => t.id === overId)
      const activeTopic = topics.find((t) => t.id === activeId)

      if (!overTopic || !activeTopic) return

      // 同列内排序
      if (activeTopic.status === overTopic.status) {
        moveWithinStatus(projectId, activeTopic.status, activeId, overId)
      } else {
        // 跨列移动
        if (!canTransitionTo(activeTopic.status, overTopic.status)) {
          toast.error(`无法从 "${activeTopic.status}" 转换到 "${overTopic.status}"`)
          return
        }

        // 乐观更新
        moveToStatus(projectId, activeId, overTopic.status, overId)

        // 持久化到文件
        try {
          const { content } = await fetchFile({
            base: FS_BASE_KEYS.RANTNOTE,
            path: activeTopic.id,
            projectId
          })

          const existingTopic = parseTopicMDX(activeTopic.id, content)
          if (!existingTopic) {
            throw new Error('Failed to parse existing topic')
          }

          const updatedTopic: Topic = {
            ...existingTopic,
            status: overTopic.status,
            updatedAt: new Date().toISOString()
          }

          const newContent = generateTopicMDX(updatedTopic)

          await orpc.fs.write.call({
            base: FS_BASE_KEYS.RANTNOTE,
            path: activeTopic.id,
            content: newContent,
            projectId
          })

          toast.success('状态已更新')
        } catch (error) {
          console.error('Failed to update topic status:', error)
          toast.error('更新状态失败')
          // 回滚状态
          moveToStatus(projectId, activeId, activeTopic.status, activeId)
        }
      }
    },
    [
      projectId,
      topics,
      setTopicPoolActiveId,
      setTopicPoolLastOverId,
      applyTopicStatusLocal,
      moveWithinStatus,
      moveToStatus
    ]
  )

  // 处理拖拽悬停
  const handleDragOver = useCallback(
    (event: DragOverEvent) => {
      const { over } = event
      if (over) {
        setTopicPoolLastOverId(projectId, over.id as string)
      }
    },
    [projectId, setTopicPoolLastOverId]
  )

  // 处理新建选题
  const handleCreateTopic = useCallback(
    async (data: {
      title: string
      description: string
      status: TopicStatus
      sourceType: 'inbox' | 'transcript' | 'manual' | 'ai-suggested'
      tags: string[]
    }) => {
      if (!projectId) return

      try {
        // 生成唯一 ID
        const timestamp = Date.now()
        const slug = data.title.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
        const topicId = `topic/${timestamp}-${slug}.mdx`
        const now = new Date().toISOString()

        // 创建临时选题对象用于乐观更新
        const tempTopic: Topic = {
          id: topicId,
          title: data.title,
          status: data.status,
          description: data.description || undefined,
          sourceType: data.sourceType,
          tags: data.tags.length > 0 ? data.tags : undefined,
          createdAt: now,
          updatedAt: now
        }

        // 生成 MDX 内容
        const content = generateTopicMDX(tempTopic)

        console.log('[TopicPool] Creating topic:', {
          topicId,
          projectId
        })
        console.log('[TopicPool] Generated MDX content:')
        console.log(content)

        // 写入文件
        const result = await orpc.fs.write.call({
          base: FS_BASE_KEYS.RANTNOTE,
          path: topicId,
          content,
          projectId
        })

        console.log('[TopicPool] Write result:', result)

        // 写入成功后才做乐观更新，避免写入失败时UI不一致
        addTopicLocal(projectId, tempTopic)
        toast.success('选题已创建')
      } catch (error) {
        console.error('[TopicPool] Failed to create topic:', error)
        toast.error('创建选题失败: ' + (error as Error).message)
        // 失败时重新加载以确保数据一致性
        loadTopics()
      }
    },
    [projectId, loadTopics, addTopicLocal]
  )

  // 处理保存编辑
  const handleSaveEdit = useCallback(
    async (topicId: string, updates: Partial<Topic>) => {
      if (!projectId) return

      try {
        // 读取现有文件
        const { content } = await fetchFile({
          base: FS_BASE_KEYS.RANTNOTE,
          path: topicId,
          projectId
        })

        const existingTopic = parseTopicMDX(topicId, content)
        if (!existingTopic) {
          throw new Error('Failed to parse existing topic')
        }

        // 合并更新
        const updatedTopic: Topic = {
          ...existingTopic,
          ...updates,
          updatedAt: new Date().toISOString()
        }

        // 生成新的 MDX 内容
        const newContent = generateTopicMDX(updatedTopic)

        // 写入文件
        await orpc.fs.write.call({
          base: FS_BASE_KEYS.RANTNOTE,
          path: topicId,
          content: newContent,
          projectId
        })

        // 写入成功后更新 store
        updateTopicLocal(projectId, topicId, updatedTopic)
        toast.success('选题已更新')
      } catch (error) {
        console.error('Failed to update topic:', error)
        toast.error('更新选题失败: ' + (error as Error).message)
        // 失败时重新加载以确保数据一致性
        loadTopics()
      }
    },
    [projectId, loadTopics, updateTopicLocal]
  )

  // 处理删除选题
  const handleDeleteTopic = useCallback(
    async (topic: Topic) => {
      if (!projectId) return

      try {
        await orpc.fs.remove.call({
          base: FS_BASE_KEYS.RANTNOTE,
          path: topic.id,
          projectId
        })

        // 删除成功后才做乐观更新
        removeTopicLocal(projectId, topic.id)
        toast.success('选题已删除')
      } catch (error) {
        console.error('Failed to delete topic:', error)
        toast.error('删除选题失败: ' + (error as Error).message)
        // 失败时重新加载以确保数据一致性
        loadTopics()
      }
    },
    [projectId, loadTopics, removeTopicLocal]
  )

  // 处理状态变化（通过菜单）
  const handleStatusChange = useCallback(
    async (topic: Topic, newStatus: TopicStatus) => {
      if (!canTransitionTo(topic.status, newStatus)) {
        toast.error(`无法从 "${topic.status}" 转换到 "${newStatus}"`)
        return
      }

      // 乐观更新
      applyTopicStatusLocal(projectId, topic.id, newStatus)

      // 持久化到文件
      try {
        const { content } = await fetchFile({
          base: FS_BASE_KEYS.RANTNOTE,
          path: topic.id,
          projectId
        })

        const existingTopic = parseTopicMDX(topic.id, content)
        if (!existingTopic) {
          throw new Error('Failed to parse existing topic')
        }

        const updatedTopic: Topic = {
          ...existingTopic,
          status: newStatus,
          updatedAt: new Date().toISOString()
        }

        const newContent = generateTopicMDX(updatedTopic)

        await orpc.fs.write.call({
          base: FS_BASE_KEYS.RANTNOTE,
          path: topic.id,
          content: newContent,
          projectId
        })

        toast.success('状态已更新')
      } catch (error) {
        console.error('Failed to update topic status:', error)
        toast.error('更新状态失败')
        // 回滚状态
        applyTopicStatusLocal(projectId, topic.id, topic.status)
      }
    },
    [projectId, applyTopicStatusLocal]
  )

  // 获取当前拖拽的选题
  const activeTopic = useMemo(() => {
    if (!activeId) return null
    return topics.find((t) => t.id === activeId) || null
  }, [activeId, topics])

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h2 className="text-sm font-semibold">选题池</h2>
        <div className="flex items-center gap-2">
          <NewTopicDialog onCreate={handleCreateTopic} />
          <Button
            variant="ghost"
            size="sm"
            onClick={loadTopics}
            disabled={loading}
            className="gap-2"
          >
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            刷新
          </Button>
        </div>
      </div>

      {/* Kanban Board */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragOver={handleDragOver}
      >
        <div className="flex gap-3 overflow-x-auto p-4">
          {TOPIC_COLUMNS.map((col) => (
            <TopicColumn
              key={col.id}
              columnId={col.id}
              topics={topicsByStatus[col.id]}
              activeId={activeId}
              onEdit={(topic) => {
                setEditingTopic(topic)
                setEditDialogOpen(true)
              }}
              onDelete={handleDeleteTopic}
              onStatusChange={handleStatusChange}
              onManageThumbnails={onManageThumbnails}
            />
          ))}
        </div>

        {/* Drag Overlay */}
        <DragOverlay>
          {activeTopic && <TopicCardOverlay topic={activeTopic} />}
        </DragOverlay>
      </DndContext>

      {/* Edit Dialog */}
      {editingTopic && (
        <EditTopicDialog
          topic={editingTopic}
          open={editDialogOpen}
          onOpenChange={setEditDialogOpen}
          onSave={handleSaveEdit}
        />
      )}
    </div>
  )
}
