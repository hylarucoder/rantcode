/**
 * 看板面板
 *
 * 显示任务看板，支持拖拽排序和状态更新。
 * 逻辑已拆分到子组件和 hooks 中。
 */

import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FileText } from 'lucide-react'

import type { Task } from '@shared/schemas/task'
import { FS_BASE_KEYS } from '@shared/constants'

import { useActiveVaultId } from '@/hooks/useActiveVault'
import { DocDrawer } from '@/components/DocDrawer'
import {
  useDocsTreeAutoRefetch,
  useDocsWatcher,
  useKanbanDnd,
  useKanbanFilters,
  useKanbanTasks
} from '@/hooks'

import { KanbanBoard } from './KanbanBoard'
import { KanbanEmptyState } from './KanbanEmptyState'
import { KanbanFilterBar } from './KanbanFilterBar'
import { KanbanHeader } from './KanbanHeader'
import { EditTaskDialog } from './EditTaskDialog'

interface KanbanPanelProps {
  onChatWithFile?: (filePath: string) => void
}

export function KanbanPanel({ onChatWithFile }: KanbanPanelProps) {
  const vaultId = useActiveVaultId()
  const { t } = useTranslation()

  // 文档抽屉状态 (用于菜单中的"打开文件")
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [selectedTask, setSelectedTask] = useState<Task | null>(null)

  // 编辑任务对话框状态
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)

  // 在菜单中打开预览（保留 DocDrawer 用途）
  const _openDocDrawer = (task: Task) => {
    setSelectedTask(task)
    setDrawerOpen(true)
  }
  void _openDocDrawer // suppress unused warning

  // 新建任务对话框状态
  const [newTaskDialogOpen, setNewTaskDialogOpen] = useState(false)

  // Cmd+N 快捷键打开新建任务对话框
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'n') {
        e.preventDefault()
        setNewTaskDialogOpen(true)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  // 监听文档变化
  useDocsWatcher(vaultId)
  useDocsTreeAutoRefetch(vaultId, 2)

  // 任务管理 hook
  const {
    tasks,
    loading,
    projectFolders,
    handleRefresh,
    updateTaskStatus,
    handleCreateTask,
    handleDeleteTask,
    tasksRef
  } = useKanbanTasks({ vaultId })

  // 筛选 hook
  const {
    searchQuery,
    priorityFilter,
    hasActiveFilters,
    setSearchQuery,
    setPriorityFilter,
    clearFilters,
    filteredTasks,
    filteredTasksByStatus
  } = useKanbanFilters(tasks)

  // 拖拽 hook
  const {
    sensors,
    collisionDetection,
    handleDragStart,
    handleDragOver,
    handleDragEnd,
    activeId,
    activeTask
  } = useKanbanDnd({
    vaultId,
    tasks,
    tasksRef,
    onStatusChange: (task, newStatus) => void updateTaskStatus(task, newStatus)
  })

  // 打开编辑任务对话框 (React Compiler 自动 memoize)
  const openInEditor = (filePath: string) => {
    const task = tasks.find((t) => t.filePath === filePath)
    if (task) {
      setEditingTask(task)
      setEditDialogOpen(true)
    }
  }

  return (
    <div className="flex h-full flex-col overflow-hidden bg-background/50">
      {/* Header */}
      <KanbanHeader
        t={t}
        filteredCount={filteredTasks.length}
        totalCount={tasks.length}
        loading={loading}
        newTaskDialogOpen={newTaskDialogOpen}
        projectFolders={projectFolders}
        onNewTaskDialogOpenChange={setNewTaskDialogOpen}
        onCreateTask={handleCreateTask}
        onRefresh={() => void handleRefresh()}
      />

      {/* Filter Bar */}
      <KanbanFilterBar
        searchQuery={searchQuery}
        priorityFilter={priorityFilter}
        hasActiveFilters={hasActiveFilters}
        onSearchChange={setSearchQuery}
        onPriorityChange={setPriorityFilter}
        onClearFilters={clearFilters}
      />

      {/* Loading / Empty State */}
      <KanbanEmptyState t={t} loading={loading} taskCount={tasks.length} />

      {/* Kanban Board */}
      {filteredTasks.length > 0 && (
        <KanbanBoard
          t={t}
          sensors={sensors}
          collisionDetection={collisionDetection}
          filteredTasksByStatus={filteredTasksByStatus}
          activeId={activeId}
          activeTask={activeTask}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
          onOpenFile={openInEditor}
          onChatWithFile={onChatWithFile}
          onStatusChange={(task, newStatus) => void updateTaskStatus(task, newStatus)}
          onDelete={(task) => void handleDeleteTask(task)}
        />
      )}

      {/* Footer hint */}
      <div className="border-t border-border/50 px-4 py-2">
        <p className="text-xs text-muted-foreground">
          <FileText className="mr-1 inline-block h-3 w-3" />
          {t('workspace.kanban.footerHint')}
        </p>
      </div>

      {/* 文档预览抽屉 */}
      <DocDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        filePath={selectedTask?.filePath}
        title={selectedTask?.title}
        vaultId={vaultId}
        base={FS_BASE_KEYS.VAULT_ROOT}
        inset={{ top: 40 }}
      />

      {/* 编辑任务对话框 */}
      <EditTaskDialog
        task={editingTask}
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        onSaved={() => void handleRefresh()}
        t={t}
      />
    </div>
  )
}
