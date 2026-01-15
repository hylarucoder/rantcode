/**
 * 选题池面板
 *
 * 显示选题看板，支持拖拽排序和状态更新。
 * 逻辑已拆分到 hooks 中。
 */

import { useState } from 'react'

import { closestCorners, DndContext, DragOverlay } from '@dnd-kit/core'
import { RefreshCw } from 'lucide-react'

import { useActiveVaultId } from '@/hooks/useActiveVault'
import { useParaConfig } from '@/hooks/useParaConfig'
import { Button } from '@/components/ui/button'
import { useEntityAutoLoad, useEntityFileLoader } from '@/hooks/useEntityFileLoader'
import { useMdxFiles } from '@/hooks/useMdxFiles'
import { FS_BASE_KEYS } from '@shared/constants'
import type { Topic, TopicStatus } from '@/features/workspace/types'
import { isTopicStatus, createEmptyTopicsByStatus } from '@/features/workspace/types'
import { cn } from '@/lib/utils'
import { BoardProvider } from '@/components/board'

import { DEFAULT_PARA_DIRS } from '@shared/orpc/schemas'

import { selectProjectTopics, useTopicPoolStore } from '@renderer/store'
import { parseTopicMDX } from '../utils/topicParser'
import { useTopicPoolDnd, useTopicActions } from '../hooks'
import { EditTopicDialog, NewTopicDialog } from './TopicFormDialog'
import {
  TopicCardOverlay,
  topicColumns,
  topicStatusConfig,
  createTopicCallbacks,
  createTopicMenuActions
} from './TopicCard'
import { TopicColumn } from './TopicColumn'

interface Props {
  onManageThumbnails?: (topic: Topic) => void
}

export function TopicPoolPanel({ onManageThumbnails }: Props) {
  const vaultId = useActiveVaultId()
  const { config: paraConfig } = useParaConfig()

  // Get area path from PARA config or use default
  const areaPath = paraConfig?.area ?? DEFAULT_PARA_DIRS.area

  // Store 状态
  const ensureTopicPool = useTopicPoolStore((s) => s.ensure)
  const setTopicPoolLoading = useTopicPoolStore((s) => s.setLoading)
  const applyLoaded = useTopicPoolStore((s) => s.applyLoaded)

  const topics = useTopicPoolStore(selectProjectTopics(vaultId))
  const loading = useTopicPoolStore((s) =>
    vaultId ? (s.projects[vaultId]?.loading ?? true) : true
  )

  // 使用共享 hook 获取 topic 文件
  const { filesKey: topicFilesKey, filesRef: topicFilesRef } = useMdxFiles({
    dirName: `${areaPath}/topic`,
    vaultId: vaultId,
    base: FS_BASE_KEYS.VAULT_ROOT,
    depth: 3
  })

  // 使用共享 hook 加载选题数据
  const { load: loadTopics } = useEntityFileLoader({
    vaultId,
    filesRef: topicFilesRef,
    parseFile: parseTopicMDX,
    ensure: ensureTopicPool,
    setLoading: setTopicPoolLoading,
    applyLoaded: applyLoaded,
    errorMessage: '加载选题失败',
    debug: true,
    entityName: 'Topic',
    base: FS_BASE_KEYS.VAULT_ROOT
  })

  // 自动加载：文件列表变化时重新加载
  useEntityAutoLoad({
    vaultId,
    filesKey: topicFilesKey,
    load: loadTopics,
    ensure: ensureTopicPool,
    setLoading: setTopicPoolLoading,
    applyLoaded: applyLoaded as (
      vaultId: string,
      items: unknown[],
      options?: { replaceOrder?: boolean }
    ) => void,
    debug: true
  })

  // 编辑对话框状态
  const [editingTopic, setEditingTopic] = useState<Topic | null>(null)
  const [editDialogOpen, setEditDialogOpen] = useState(false)

  // 拖拽逻辑
  const { sensors, handleDragStart, handleDragOver, handleDragEnd, activeId, activeTopic } =
    useTopicPoolDnd({ vaultId, topics })

  // CRUD 操作
  const {
    handleCreateTopic,
    handleSaveEdit,
    handleDeleteTopic,
    handleStatusChange,
    handleChatWithTopic
  } = useTopicActions({ vaultId, loadTopics, areaPath })

  // 按状态分组
  const topicsByStatus = (() => {
    const groups = createEmptyTopicsByStatus()
    for (const topic of topics) {
      if (isTopicStatus(topic.status)) {
        groups[topic.status].push(topic)
      }
    }
    return groups
  })()

  // 回调函数
  const handleEditTopic = (topic: Topic) => {
    setEditingTopic(topic)
    setEditDialogOpen(true)
  }

  const handleDeleteTopicCallback = (topic: Topic) => {
    void handleDeleteTopic(topic)
  }

  const handleStatusChangeCallback = (topic: Topic, status: TopicStatus) => {
    void handleStatusChange(topic, status)
  }

  const handleChatCallback = (topic: Topic) => {
    handleChatWithTopic(topic)
  }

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
      <BoardProvider
        value={{
          columns: topicColumns,
          statusConfig: topicStatusConfig,
          callbacks: createTopicCallbacks({
            onChat: handleChatCallback,
            onStatusChange: handleStatusChangeCallback,
            onDelete: handleDeleteTopicCallback
          }),
          menuActions: createTopicMenuActions({
            onEdit: handleEditTopic,
            onManageThumbnails
          })
        }}
      >
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragEnd={(event) => void handleDragEnd(event)}
          onDragOver={handleDragOver}
        >
          <div className="flex gap-3 overflow-x-auto p-4">
            {topicColumns.map((col) => (
              <TopicColumn
                key={col.id}
                columnId={
                  col.id as 'idea' | 'validated' | 'scheduled' | 'in-progress' | 'published'
                }
                topics={topicsByStatus[col.id]}
                activeId={activeId}
              />
            ))}
          </div>

          {/* Drag Overlay */}
          <DragOverlay>{activeTopic && <TopicCardOverlay topic={activeTopic} />}</DragOverlay>
        </DndContext>
      </BoardProvider>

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
