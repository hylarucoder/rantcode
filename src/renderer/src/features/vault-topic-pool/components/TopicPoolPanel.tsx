/**
 * 选题池面板
 *
 * 显示选题看板，支持拖拽排序和状态更新。
 */

import { useState, useMemo, useCallback, useRef } from 'react'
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
import { fetchFile } from '@/features/docs/api/fs'
import { orpc } from '@/lib/orpcQuery'
import { FS_BASE_KEYS } from '@shared/constants'
import { EMPTY_TOPICS, useTopicPoolStore } from '../state/topicPoolStore'
import type { Topic, TopicStatus } from '@/features/workspace/types'
import { TOPIC_COLUMNS, canTransitionTo } from './constants'
import { TopicColumn } from './TopicColumn'
import { TopicCardOverlay } from './TopicCard'
import { NewTopicDialog } from './NewTopicDialog'
import { EditTopicDialog } from './EditTopicDialog'
import { parseTopicMDX, generateTopicMDX } from '../utils/topicParser'
import { useMdxFiles, useEntityFileLoader, useEntityAutoLoad } from '@/features/shared/entity-file-loader'
import { useActiveVaultId } from '@/app/hooks/useActiveVault'
import { useQuickAssistantStore } from '@/features/quick-assistant'
import { getTopicAnalysisPrompt } from '@shared/prompts'

export interface TopicPoolPanelProps {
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

export function TopicPoolPanel({ onManageThumbnails }: TopicPoolPanelProps) {
  const vaultId = useActiveVaultId()

  // 全局聊天 store
  const { setInitialPrompt, setSelectedProjectId, open: openQuickAssistant } = useQuickAssistantStore()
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
    vaultId ? (s.projects[vaultId]?.topics ?? EMPTY_TOPICS) : EMPTY_TOPICS
  )
  const loading = useTopicPoolStore((s) =>
    vaultId ? (s.projects[vaultId]?.loading ?? true) : true
  )
  const activeId = useTopicPoolStore((s) =>
    vaultId ? (s.projects[vaultId]?.activeId ?? null) : null
  )

  const _lastVaultIdRef = useRef<string | null>(null)

  // 使用共享 hook 获取 topic 文件
  const { filesKey: topicFilesKey, filesRef: topicFilesRef } = useMdxFiles({
    dirName: 'topic',
    vaultId: vaultId
  })

  // 使用共享 hook 加载选题数据
  const { load: loadTopics } = useEntityFileLoader({
    vaultId,
    filesRef: topicFilesRef,
    parseFile: parseTopicMDX,
    ensure: ensureTopicPool,
    setLoading: setTopicPoolLoading,
    applyLoaded: applyLoadedTopics,
    errorMessage: '加载选题失败',
    debug: true,
    entityName: 'Topic'
  })

  // 自动加载：文件列表变化时重新加载
  useEntityAutoLoad({
    vaultId,
    filesKey: topicFilesKey,
    load: loadTopics,
    ensure: ensureTopicPool,
    setLoading: setTopicPoolLoading,
    applyLoaded: applyLoadedTopics,
    debug: true
  })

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
      setTopicPoolActiveId(vaultId, active.id as string)
    },
    [vaultId, setTopicPoolActiveId]
  )

  // 处理拖拽结束
  const handleDragEnd = useCallback(
    async (event: DragEndEvent) => {
      const { active, over } = event
      setTopicPoolActiveId(vaultId, null)
      setTopicPoolLastOverId(vaultId, null)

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
        applyTopicStatusLocal(vaultId, activeId, targetStatus)

        // 持久化到文件
        try {
          const { content } = await fetchFile({
            base: FS_BASE_KEYS.RANTNOTE,
            path: activeTopic.id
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
            content: newContent
          })

          toast.success('状态已更新')
        } catch (error) {
          console.error('Failed to update topic status:', error)
          toast.error('更新状态失败')
          // 回滚状态
          applyTopicStatusLocal(vaultId, activeId, activeTopic.status)
        }
        return
      }

      // 拖拽到卡片
      const overTopic = topics.find((t) => t.id === overId)
      const activeTopic = topics.find((t) => t.id === activeId)

      if (!overTopic || !activeTopic) return

      // 同列内排序
      if (activeTopic.status === overTopic.status) {
        moveWithinStatus(vaultId, activeTopic.status, activeId, overId)
      } else {
        // 跨列移动
        if (!canTransitionTo(activeTopic.status, overTopic.status)) {
          toast.error(`无法从 "${activeTopic.status}" 转换到 "${overTopic.status}"`)
          return
        }

        // 乐观更新
        moveToStatus(vaultId, activeId, overTopic.status, overId)

        // 持久化到文件
        try {
          const { content } = await fetchFile({
            base: FS_BASE_KEYS.RANTNOTE,
            path: activeTopic.id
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
            content: newContent
          })

          toast.success('状态已更新')
        } catch (error) {
          console.error('Failed to update topic status:', error)
          toast.error('更新状态失败')
          // 回滚状态
          moveToStatus(vaultId, activeId, activeTopic.status, activeId)
        }
      }
    },
    [
      vaultId,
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
        setTopicPoolLastOverId(vaultId, over.id as string)
      }
    },
    [vaultId, setTopicPoolLastOverId]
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
      if (!vaultId) return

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
          vaultId
        })
        console.log('[TopicPool] Generated MDX content:')
        console.log(content)

        // 写入文件
        const result = await orpc.fs.write.call({
          base: FS_BASE_KEYS.RANTNOTE,
          path: topicId,
          content
        })

        console.log('[TopicPool] Write result:', result)

        // 写入成功后才做乐观更新，避免写入失败时UI不一致
        addTopicLocal(vaultId, tempTopic)
        toast.success('选题已创建')
      } catch (error) {
        console.error('[TopicPool] Failed to create topic:', error)
        toast.error('创建选题失败: ' + (error as Error).message)
        // 失败时重新加载以确保数据一致性
        void loadTopics()
      }
    },
    [vaultId, loadTopics, addTopicLocal]
  )

  // 处理保存编辑
  const handleSaveEdit = useCallback(
    async (topicId: string, updates: Partial<Topic>) => {
      if (!vaultId) return

      try {
        // 读取现有文件
        const { content } = await fetchFile({
          base: FS_BASE_KEYS.RANTNOTE,
          path: topicId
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
          content: newContent
        })

        // 写入成功后更新 store
        updateTopicLocal(vaultId, topicId, updatedTopic)
        toast.success('选题已更新')
      } catch (error) {
        console.error('Failed to update topic:', error)
        toast.error('更新选题失败: ' + (error as Error).message)
        // 失败时重新加载以确保数据一致性
        void loadTopics()
      }
    },
    [vaultId, loadTopics, updateTopicLocal]
  )

  // 处理删除选题
  const handleDeleteTopic = useCallback(
    async (topic: Topic) => {
      if (!vaultId) return

      try {
        await orpc.fs.remove.call({
          base: FS_BASE_KEYS.RANTNOTE,
          path: topic.id
        })

        // 删除成功后才做乐观更新
        removeTopicLocal(vaultId, topic.id)
        toast.success('选题已删除')
      } catch (error) {
        console.error('Failed to delete topic:', error)
        toast.error('删除选题失败: ' + (error as Error).message)
        // 失败时重新加载以确保数据一致性
        void loadTopics()
      }
    },
    [vaultId, loadTopics, removeTopicLocal]
  )

  // 处理状态变化（通过菜单）
  const handleStatusChange = useCallback(
    async (topic: Topic, newStatus: TopicStatus) => {
      if (!canTransitionTo(topic.status, newStatus)) {
        toast.error(`无法从 "${topic.status}" 转换到 "${newStatus}"`)
        return
      }

      // 乐观更新
      applyTopicStatusLocal(vaultId, topic.id, newStatus)

      // 持久化到文件
      try {
        const { content } = await fetchFile({
          base: FS_BASE_KEYS.RANTNOTE,
          path: topic.id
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
          content: newContent
        })

        toast.success('状态已更新')
      } catch (error) {
        console.error('Failed to update topic status:', error)
        toast.error('更新状态失败')
        // 回滚状态
        applyTopicStatusLocal(vaultId, topic.id, topic.status)
      }
    },
    [vaultId, applyTopicStatusLocal]
  )

  // 处理选题点击 - 打开聊天助手
  const handleChatWithTopic = useCallback(
    (topic: Topic) => {
      console.log('[TopicPool] Chat with topic, setting vaultId:', vaultId)
      const prompt = getTopicAnalysisPrompt({
        title: topic.title,
        description: topic.description,
        tags: topic.tags,
        sourceType: topic.sourceType,
        confidence: topic.confidence,
        status: topic.status
      })

      setSelectedProjectId(vaultId)
      setInitialPrompt(prompt)
      openQuickAssistant()
    },
    [vaultId, setSelectedProjectId, setInitialPrompt, openQuickAssistant]
  )

  // 稳定的回调函数引用（用于传递给 TopicColumn，避免不必要的重新渲染）
  const handleEditTopic = useCallback(
    (topic: Topic) => {
      setEditingTopic(topic)
      setEditDialogOpen(true)
    },
    [setEditingTopic, setEditDialogOpen]
  )

  const handleDeleteTopicCallback = useCallback(
    (topic: Topic) => {
      void handleDeleteTopic(topic)
    },
    [handleDeleteTopic]
  )

  const handleStatusChangeCallback = useCallback(
    (topic: Topic, status: TopicStatus) => {
      void handleStatusChange(topic, status)
    },
    [handleStatusChange]
  )

  const handleChatCallback = useCallback(
    (topic: Topic) => {
      void handleChatWithTopic(topic)
    },
    [handleChatWithTopic]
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
          <NewTopicDialog onCreate={(data) => void handleCreateTopic(data)} />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void loadTopics()}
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
        onDragEnd={(event) => void handleDragEnd(event)}
        onDragOver={handleDragOver}
      >
        <div className="flex gap-3 overflow-x-auto p-4">
          {TOPIC_COLUMNS.map((col) => (
            <TopicColumn
              key={col.id}
              columnId={col.id}
              topics={topicsByStatus[col.id]}
              activeId={activeId}
              onEdit={handleEditTopic}
              onDelete={handleDeleteTopicCallback}
              onStatusChange={handleStatusChangeCallback}
              onManageThumbnails={onManageThumbnails}
              onChat={handleChatCallback}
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
          onSave={(topicId, updates) => void handleSaveEdit(topicId, updates)}
        />
      )}
    </div>
  )
}
