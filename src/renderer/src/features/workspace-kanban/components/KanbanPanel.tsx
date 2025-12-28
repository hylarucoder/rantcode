/**
 * 看板面板
 *
 * 显示任务看板，支持拖拽排序和状态更新。
 * 逻辑已拆分到子组件和 utils 中。
 */

import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  DndContext,
  DragOverlay,
  closestCorners,
  pointerWithin,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragEndEvent,
  type DragOverEvent,
  type CollisionDetection
} from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { FileText, RefreshCw, Search, Filter } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { DocDrawer } from '@/components/DocDrawer'
import { useFsTreeQuery } from '@/features/spec/api/hooks'
import { fetchFile } from '@/features/spec/api/fs'
import { useDocsWatcher, useDocsTreeAutoRefetch } from '@/features/spec/state/docsStore'
import { orpc } from '@/lib/orpcQuery'
import { toast } from 'sonner'
import type { FsTreeNode } from '@/shared/orpc/schemas'
import { useQuickAssistantStore } from '@/features/quick-assistant'
import { getLogger } from '@/lib/logger'
import { EMPTY_TASKS, useProjectKanbanStore, selectProjectTasks, selectProjectLoading, selectProjectActiveId } from '../state/kanbanStore'
import { getTaskCreatePrompt, getTaskCheckStatusPrompt } from '@shared/prompts'
import { FS_BASE_KEYS } from '@shared/constants'

import {
  TASK_COLUMNS,
  TaskCardOverlay,
  KanbanColumn,
  NewTaskDialog,
  KanbanProvider
} from './index'
import type { Task, TaskStatus, TaskPriority } from '@shared/schemas/task'
import { parseFrontmatter, updateFrontmatter, titleFromFilename } from '@/features/workspace/utils/frontmatterParser'
import { safeParseTaskFrontmatter } from '@shared/schemas/task'
import { useActiveVaultId } from '@/app/hooks/useActiveVault'

/**
 * 类型守卫：检查是否为有效的 TaskPriority
 */
function isTaskPriority(value: unknown): value is TaskPriority {
  return value === 'P0' || value === 'P1' || value === 'P2'
}

/**
 * 类型守卫：检查是否为 FsTreeNode
 */
function isFsTreeNode(node: unknown): node is FsTreeNode {
  return (
    typeof node === 'object' &&
    node !== null &&
    'path' in node &&
    'name' in node &&
    'dir' in node
  )
}

interface KanbanPanelProps {
  onChatWithFile?: (filePath: string) => void
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`timeout after ${ms}ms: ${label}`))
    }, ms)

    promise.then(
      (v) => {
        clearTimeout(timer)
        resolve(v)
      },
      (err) => {
        clearTimeout(timer)
        reject(err)
      }
    )
  })
}

function createEmptyTasksByStatus(): Record<TaskStatus, Task[]> {
  return {
    backlog: [],
    todo: [],
    doing: [],
    'in-review': [],
    done: [],
    canceled: []
  }
}

function isTaskStatus(v: unknown): v is TaskStatus {
  return (
    v === 'backlog' ||
    v === 'todo' ||
    v === 'doing' ||
    v === 'in-review' ||
    v === 'done' ||
    v === 'canceled'
  )
}

export function KanbanPanel({ onChatWithFile }: KanbanPanelProps) {
  const vaultId = useActiveVaultId()
  // Alias for compatibility with existing internal code
  const projectId = vaultId
  const { t } = useTranslation()
  const log = useMemo(() => getLogger('workspace.kanban'), [])

  const ensureKanban = useProjectKanbanStore((s) => s.ensure)
  const setKanbanLoading = useProjectKanbanStore((s) => s.setLoading)
  const applyLoadedTasks = useProjectKanbanStore((s) => s.applyLoadedTasks)
  const applyTaskStatusLocal = useProjectKanbanStore((s) => s.applyTaskStatusLocal)
  const moveWithinStatus = useProjectKanbanStore((s) => s.moveWithinStatus)
  const moveToStatus = useProjectKanbanStore((s) => s.moveToStatus)
  const setKanbanActiveId = useProjectKanbanStore((s) => s.setActiveId)
  const setKanbanLastOverId = useProjectKanbanStore((s) => s.setLastOverId)

  const tasks = useProjectKanbanStore(selectProjectTasks(projectId))
  // 控制任务加载状态（用于整体 loading 展示 & 刷新按钮动画）
  const loading = useProjectKanbanStore(selectProjectLoading(projectId))
  const activeId = useProjectKanbanStore(selectProjectActiveId(projectId))

  const spinnerTokenRef = useRef(0)
  const lastProjectIdRef = useRef<string | null>(null)
  const tasksRef = useRef<Task[]>([])
  const taskFilesRef = useRef<{ name: string; path: string }[]>([])
  const queryClient = useQueryClient()

  // 文档抽屉状态
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [selectedTask, setSelectedTask] = useState<Task | null>(null)

  // 新建任务对话框状态
  const [newTaskDialogOpen, setNewTaskDialogOpen] = useState(false)

  // 筛选和搜索状态
  const [searchQuery, setSearchQuery] = useState('')
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | 'all'>('all')
  const [ownerFilter, setOwnerFilter] = useState<string | undefined>(undefined)

  // Cmd+N 快捷键打开新建任务对话框
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Cmd/Ctrl + N 打开新建任务对话框
      if ((e.metaKey || e.ctrlKey) && e.key === 'n') {
        e.preventDefault()
        setNewTaskDialogOpen(true)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  // 全局聊天 store
  const { setInitialPrompt, setSelectedProjectId, open: openQuickAssistant } = useQuickAssistantStore()

  // 监听文档变化（修复文件修改不更新的问题）
  useDocsWatcher(projectId)
  // 文件变化时自动刷新文件树（task 目录深度为 2）
  useDocsTreeAutoRefetch(projectId, 2)

  // 点击标题打开文档
  const _handleTitleClick = useCallback((task: Task) => {
    setSelectedTask(task)
    setDrawerOpen(true)
  }, [])

  // 配置拖拽传感器
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 }
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates
    })
  )

  // 自定义碰撞检测
  const collisionDetection: CollisionDetection = useCallback((args) => {
    const pointerCollisions = pointerWithin(args)
    if (pointerCollisions.length > 0) {
      return pointerCollisions
    }
    return closestCorners(args)
  }, [])

  // 获取 .rantnote/task 目录树
  const taskTreeQuery = useFsTreeQuery({
    base: FS_BASE_KEYS.RANTNOTE,
    depth: 2,
    vaultId: projectId,
    enabled: !!projectId
  })

  // 从目录树中提取 task 文件
  const taskFiles = useMemo(() => {
    const root = taskTreeQuery.data as FsTreeNode | null
    if (!root?.children) return []

    const taskDir = root.children.find(
      (child): child is FsTreeNode => {
        return isFsTreeNode(child) && child.dir && (child.name === 'task' || child.path.endsWith('/task'))
      }
    )
    if (!taskDir?.children) return []

    return taskDir.children
      .filter((child): child is FsTreeNode => {
        return (
          isFsTreeNode(child) &&
          !child.dir &&
          child.name.endsWith('.md') &&
          child.name.toLowerCase() !== 'readme.md'
        )
      })
      .map((child) => ({
        name: child.name,
        path: child.path
      }))
  }, [taskTreeQuery.data])

  const taskFilesKey = useMemo(() => {
    if (!projectId) return ''
    // 用稳定 key 避免 taskTreeQuery.data 引用抖动导致 effect 死循环
    return taskFiles
      .map((f) => f.path)
      .slice()
      .sort()
      .join('\n')
  }, [projectId, taskFiles])

  useEffect(() => {
    taskFilesRef.current = taskFiles
  }, [taskFiles])

  // 加载任务文件内容
  const loadTasks = useCallback(
    async (options?: { showSpinner?: boolean }) => {
      const showSpinner = options?.showSpinner ?? false
      const token = showSpinner ? (spinnerTokenRef.current += 1) : spinnerTokenRef.current

      log.debug('loadTasks-start', { showSpinner, token, projectId })
      if (showSpinner && projectId) setKanbanLoading(projectId, true)

      try {
        const files = taskFilesRef.current
        if (!projectId || files.length === 0) {
          log.debug('loadTasks-empty', { projectId, filesLength: files.length })
          if (projectId) {
            applyLoadedTasks(projectId, [], { replaceOrder: true })
            setKanbanLoading(projectId, false)
          }
          lastProjectIdRef.current = projectId || null
          return
        }

        const FILE_TIMEOUT_MS = 8000

        const results = await Promise.allSettled(
          files.map(async (file) => {
            const { content } = await withTimeout(
              fetchFile({
                base: FS_BASE_KEYS.RANTNOTE,
                path: file.path,
                vaultId: projectId
              }),
              FILE_TIMEOUT_MS,
              file.path
            )

            const rawFm = parseFrontmatter(content)
            const fm = safeParseTaskFrontmatter(rawFm)
            const task: Task = {
              id: file.path,
              title: fm?.title || titleFromFilename(file.name),
              status: isTaskStatus(fm?.status) ? fm.status : 'backlog',
              priority: isTaskPriority(fm?.priority) ? fm.priority : undefined,
              owner: typeof fm?.owner === 'string' ? fm.owner : undefined,
              filePath: file.path
            }
            return task
          })
        )

        const loadedTasks: Task[] = []
        let failedCount = 0
        for (let i = 0; i < results.length; i += 1) {
          const r = results[i]
          const file = files[i]
          if (r.status === 'fulfilled') {
            loadedTasks.push(r.value)
          } else {
            failedCount += 1
            log.error('task-file-load-failed', r.reason instanceof Error ? r.reason : undefined, {
              projectId,
              filePath: file?.path
            })
          }
        }

        if (failedCount > 0) {
          toast.error(`有 ${failedCount} 个任务文件加载失败/超时`)
        }

        const shouldReplace = lastProjectIdRef.current !== projectId
        lastProjectIdRef.current = projectId
        applyLoadedTasks(projectId, loadedTasks, { replaceOrder: shouldReplace })
      } finally {
        log.debug('loadTasks-finally', {
          showSpinner,
          currentToken: spinnerTokenRef.current,
          expectedToken: token,
          projectId
        })
        if (showSpinner && spinnerTokenRef.current === token) {
          if (projectId) setKanbanLoading(projectId, false)
        }
      }
    },
    [projectId, log, setKanbanLoading, applyLoadedTasks]
  )

  // 刷新看板：先 invalidate 文件树 query，然后重新加载任务
  const handleRefresh = useCallback(async () => {
    if (!projectId) return

    // Invalidate 文件树 query，触发重新获取
    await queryClient.invalidateQueries({
      queryKey: taskTreeQuery.queryKey
    })

    // 等待 query 完成（短暂延迟让数据更新）
    // 然后重新加载任务
    setTimeout(() => {
      void loadTasks({ showSpinner: true })
    }, 100)
  }, [projectId, queryClient, taskTreeQuery.queryKey, loadTasks])

  // 首次/文件列表变化时加载任务列表
  useEffect(() => {
    if (!projectId) return
    ensureKanban(projectId)
    if (!taskFilesKey) {
      log.debug('useEffect-noTaskFiles')
      // 检查当前状态，避免不必要的 state 更新（否则会与 @dnd-kit sortable refs 产生无限循环）
      const currentState = useProjectKanbanStore.getState().projects[projectId]
      if (!currentState || currentState.tasks.length > 0 || currentState.loading) {
        applyLoadedTasks(projectId, [], { replaceOrder: true })
        setKanbanLoading(projectId, false)
      }
      lastProjectIdRef.current = projectId
      return
    }
    // 只有"第一次真正有任务时"才展示 spinner；后续文件列表变化/自动刷新走静默
    const showSpinner = tasksRef.current.length === 0
    const currentTaskFiles = taskFilesRef.current
    log.debug('useEffect-loadTasks', { showSpinner, taskFilesLength: currentTaskFiles.length })
    void loadTasks({ showSpinner })
  }, [projectId, taskFilesKey, loadTasks, ensureKanban, applyLoadedTasks, setKanbanLoading, log])

  // 按状态分组任务
  const _tasksByStatus = useMemo(() => {
    const acc = createEmptyTasksByStatus()
    for (const t of tasks) {
      if (isTaskStatus(t.status)) {
        acc[t.status].push(t)
      } else {
        // 理论上不会发生（TaskStatus 已约束），但要防止 frontmatter 非法值导致 UI 崩溃
        log.warn('task-status-invalid', {
          projectId,
          taskId: t.id,
          status: t.status
        })
        acc.backlog.push({ ...t, status: 'backlog' })
      }
    }
    return acc
  }, [tasks, log, projectId])

  // 筛选后的任务
  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      // 搜索筛选
      if (searchQuery && !task.title.toLowerCase().includes(searchQuery.toLowerCase())) {
        return false
      }
      // 优先级筛选
      if (priorityFilter !== 'all' && task.priority !== priorityFilter) {
        return false
      }
      // 负责人筛选
      if (ownerFilter !== undefined && task.owner !== ownerFilter) {
        return false
      }
      return true
    })
  }, [tasks, searchQuery, priorityFilter, ownerFilter])

  // 筛选后按状态分组
  const filteredTasksByStatus = useMemo(() => {
    const acc = createEmptyTasksByStatus()
    for (const t of filteredTasks) {
      if (isTaskStatus(t.status)) {
        acc[t.status].push(t)
      }
    }
    return acc
  }, [filteredTasks])

  useEffect(() => {
    tasksRef.current = tasks
  }, [tasks])

  // 获取当前拖拽的任务
  const activeTask = useMemo(() => {
    return activeId ? (tasks.find((t) => t.id === activeId) ?? null) : null
  }, [activeId, tasks])

  // 更新任务状态
  const updateTaskStatus = useCallback(
    async (task: Task, newStatus: TaskStatus) => {
      if (!projectId) return
      if (task.status === newStatus) return

      // 乐观更新
      applyTaskStatusLocal(projectId, task.id, newStatus)

      try {
        const { content } = await fetchFile({
          base: FS_BASE_KEYS.RANTNOTE,
          path: task.filePath,
          vaultId: projectId
        })

        const newContent = updateFrontmatter(content, 'status', newStatus)

        await (
          orpc.fs.write as {
            call: (opts: {
              base: string
              path: string
              content: string
              vaultId: string
            }) => Promise<{ ok: boolean }>
          }
        ).call({
          base: FS_BASE_KEYS.RANTNOTE,
          path: task.filePath,
          content: newContent,
          vaultId: projectId
        })

        const columnLabel = TASK_COLUMNS.find((c) => c.id === newStatus)?.labelKey
        toast.success(
          t('workspace.kanban.movedTo', { column: columnLabel ? t(columnLabel) : newStatus })
        )
      } catch (err) {
        // 回滚
        applyTaskStatusLocal(projectId, task.id, task.status)
        toast.error(t('workspace.kanban.updateFailed'))
        log.error('task-status-update-failed', err instanceof Error ? err : undefined, {
          projectId,
          filePath: task.filePath,
          fromStatus: task.status,
          toStatus: newStatus
        })
      }
    },
    [projectId, applyTaskStatusLocal, t, log]
  )

  // 拖拽处理
  const handleDragStart = useCallback((event: DragStartEvent) => {
    const id = event.active.id as string
    if (projectId) setKanbanActiveId(projectId, id)
  }, [])

  const handleDragOver = useCallback((event: DragOverEvent) => {
    const { active, over } = event
    if (!over) return

    const activeId = active.id as string
    const overId = over.id as string

    if (activeId === overId) return

    // 不在 dragover 阶段更新 tasks（避免频繁 setState 造成“状态不停刷新/抖动”）
    if (projectId) setKanbanLastOverId(projectId, overId)
  }, [])

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event
      if (projectId) setKanbanActiveId(projectId, null)

      const activeId = active.id as string
      const overId =
        (over?.id as string | undefined) ??
        (projectId ? useProjectKanbanStore.getState().projects[projectId]?.lastOverId : null) ??
        null
      if (projectId) setKanbanLastOverId(projectId, null)

      if (!overId || overId === activeId) return

      const snapshot = tasksRef.current
      const activeTask = snapshot.find((t) => t.id === activeId)
      if (!activeTask) return

      const isOverColumn = overId.startsWith('column-')
      const overTask = isOverColumn ? null : snapshot.find((t) => t.id === overId)

      let targetStatus: TaskStatus
      if (isOverColumn) {
        targetStatus = overId.replace('column-', '') as TaskStatus
      } else if (overTask) {
        targetStatus = overTask.status
      } else {
        return
      }

      // 先更新 UI 的排序/归属（一次性）
      if (!projectId) return
      if (activeTask.status === targetStatus) {
        if (!overTask) return
        moveWithinStatus(projectId, targetStatus, activeId, overId)
      } else {
        moveToStatus(projectId, activeId, targetStatus, overTask ? overId : null)
      }

      // 再持久化 status（只在跨列时）
      if (activeTask.status !== targetStatus) {
        void updateTaskStatus(activeTask, targetStatus)
      }
    },
    [
      projectId,
      setKanbanActiveId,
      setKanbanLastOverId,
      moveWithinStatus,
      moveToStatus,
      updateTaskStatus
    ]
  )

  // 在编辑器中打开文件
  const openInEditor = useCallback(
    (filePath: string) => {
      log.debug('open-in-editor', { projectId, filePath })
    },
    [projectId, log]
  )

  // 创建新任务
  const handleCreateTask = useCallback(
    (params: { prompt: string; status: TaskStatus; priority: TaskPriority; owner: string }) => {
      const fullPrompt = getTaskCreatePrompt({
        status: params.status,
        priority: params.priority,
        owner: params.owner,
        prompt: params.prompt
      })

      setSelectedProjectId(projectId)
      setInitialPrompt(fullPrompt)
      openQuickAssistant()
    },
    [projectId, setSelectedProjectId, setInitialPrompt, openQuickAssistant]
  )

  // 检查任务完成状态
  const _handleCheckTaskStatus = useCallback(
    (filePath: string) => {
      setSelectedProjectId(projectId)
      setInitialPrompt(getTaskCheckStatusPrompt({ filePath }))
      openQuickAssistant()
    },
    [projectId, setSelectedProjectId, setInitialPrompt, openQuickAssistant]
  )

  // 删除任务
  const handleDeleteTask = useCallback(
    async (task: Task) => {
      if (!projectId) return

      try {
        await orpc.fs.remove.call({
          base: FS_BASE_KEYS.RANTNOTE,
          path: task.filePath,
          vaultId: projectId
        })

        toast.success('任务已删除')
        await handleRefresh()
      } catch (error) {
        console.error('Failed to delete task:', error)
        toast.error('删除任务失败')
      }
    },
    [projectId, handleRefresh]
  )

  return (
    <div className="flex h-full flex-col overflow-hidden bg-background/50">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border/50 px-4 py-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold">{t('workspace.kanban.title')}</h2>
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
            {filteredTasks.length}/{tasks.length}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <NewTaskDialog
            projectId={projectId}
            onCreateTask={handleCreateTask}
            t={t}
            open={newTaskDialogOpen}
            onOpenChange={setNewTaskDialogOpen}
          />
          <Button
            variant="ghost"
            size="sm"
            className="gap-2"
            onClick={() => void handleRefresh()}
            disabled={loading}
          >
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            {t('common.button.refresh')}
          </Button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex items-center gap-3 border-b border-border/50 px-4 py-2">
        <div className="flex items-center gap-2">
          <Search className="h-4 w-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="搜索任务..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-8 w-48"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <Select value={priorityFilter} onValueChange={(v) => setPriorityFilter(v as TaskPriority | 'all')}>
            <SelectTrigger className="w-32 h-8">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部优先级</SelectItem>
              <SelectItem value="P0">P0</SelectItem>
              <SelectItem value="P1">P1</SelectItem>
              <SelectItem value="P2">P2</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* 筛选状态清除按钮 */}
        {(searchQuery || priorityFilter !== 'all' || ownerFilter !== undefined) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearchQuery('')
              setPriorityFilter('all')
              setOwnerFilter(undefined)
            }}
            className="ml-auto text-xs"
          >
            清除筛选
          </Button>
        )}
      </div>

      {/* Loading state */}
      {loading && tasks.length === 0 && (
        <div className="flex flex-1 items-center justify-center">
          <div className="text-center text-muted-foreground">
            <RefreshCw className="mx-auto mb-2 h-6 w-6 animate-spin" />
            <p className="text-sm">{t('workspace.kanban.loading')}</p>
          </div>
        </div>
      )}

      {/* Empty state */}
      {!loading && tasks.length === 0 && (
        <div className="flex flex-1 items-center justify-center">
          <div className="text-center text-muted-foreground">
            <FileText className="mx-auto mb-2 h-8 w-8 opacity-50" />
            <p className="mb-1 text-sm font-medium">{t('workspace.kanban.empty')}</p>
            <p className="text-xs">{t('workspace.kanban.emptyHint')}</p>
          </div>
        </div>
      )}

      {/* Kanban Board */}
      {filteredTasks.length > 0 && (
        <KanbanProvider
          value={{
            onOpenFile: openInEditor,
            onChatWithFile,
            onStatusChange: (task, newStatus) => void updateTaskStatus(task, newStatus),
            onDelete: (task) => void handleDeleteTask(task)
          }}
        >
          <DndContext
            sensors={sensors}
            collisionDetection={collisionDetection}
            onDragStart={handleDragStart}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
          >
            <div className="flex flex-1 gap-3 overflow-x-auto p-4">
              {TASK_COLUMNS.map((column) => (
                <KanbanColumn
                  key={column.id}
                  columnId={column.id}
                  tasks={filteredTasksByStatus[column.id] || []}
                  activeId={activeId}
                  t={t}
                />
              ))}
            </div>

            <DragOverlay
              dropAnimation={{
                duration: 0.2,
                easing: 'ease-out'
              }}
            >
              {activeTask ? <TaskCardOverlay task={activeTask} t={t} /> : null}
            </DragOverlay>
          </DndContext>
        </KanbanProvider>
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
        projectId={projectId}
        inset={{ top: 40 }}
      />
    </div>
  )
}
