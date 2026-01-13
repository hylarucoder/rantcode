import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { Task, TaskStatus, TaskPriority } from '@shared/schemas/task'
import type { FsTreeNode } from '@shared/orpc/schemas'
import { FS_BASE_KEYS } from '@shared/constants'
import { getLogger } from '@/lib/logger'
import { useFsTreeQuery } from '@/features/docs/api/docsHooks'
import { fetchFile } from '@/features/docs/api/fsApi'
import { orpc } from '@/lib/orpcQuery'
import {
  parseFrontmatter,
  updateFrontmatter,
  titleFromFilename
} from '@/features/workspace/utils/frontmatterParser'
import { safeParseTaskFrontmatter } from '@shared/schemas/task'
import { useQuickAssistantStore } from '@/features/quick-assistant'
import { getTaskCreatePrompt } from '@shared/prompts'
import { useProjectKanbanStore, selectProjectTasks, selectProjectLoading } from '@renderer/store'
import { TASK_COLUMNS } from '@/features/vault-kanban/components/constants'
import {
  withTimeout,
  isFsTreeNode,
  isTaskStatus,
  isTaskPriority
} from '@/features/vault-kanban/utils/kanbanHelpers'

export interface UseKanbanTasksOptions {
  vaultId: string | undefined
}

export interface UseKanbanTasksReturn {
  tasks: Task[]
  loading: boolean
  taskFiles: { name: string; path: string }[]
  loadTasks: (options?: { showSpinner?: boolean }) => Promise<void>
  handleRefresh: () => Promise<void>
  updateTaskStatus: (task: Task, newStatus: TaskStatus) => Promise<void>
  handleCreateTask: (params: {
    prompt: string
    status: TaskStatus
    priority: TaskPriority
    owner: string
  }) => void
  handleDeleteTask: (task: Task) => Promise<void>
  tasksRef: React.MutableRefObject<Task[]>
}

// 模块级 logger (避免每次渲染创建)
const log = getLogger('workspace.kanban')

/**
 * 封装看板任务的加载、创建、更新和删除逻辑
 */
export function useKanbanTasks({ vaultId }: UseKanbanTasksOptions): UseKanbanTasksReturn {
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  // Store selectors
  const ensureKanban = useProjectKanbanStore((s) => s.ensure)
  const setKanbanLoading = useProjectKanbanStore((s) => s.setLoading)
  const applyLoadedTasks = useProjectKanbanStore((s) => s.applyLoadedTasks)
  const applyTaskStatusLocal = useProjectKanbanStore((s) => s.applyTaskStatusLocal)
  const tasks = useProjectKanbanStore(selectProjectTasks(vaultId))
  const loading = useProjectKanbanStore(selectProjectLoading(vaultId))

  // Quick Assistant store
  const {
    setInitialPrompt,
    setSelectedProjectId,
    open: openQuickAssistant
  } = useQuickAssistantStore()

  // Refs
  const spinnerTokenRef = useRef(0)
  const lastProjectIdRef = useRef<string | null>(null)
  const tasksRef = useRef<Task[]>([])
  const taskFilesRef = useRef<{ name: string; path: string }[]>([])

  // 查询 key (用于 invalidate)
  const taskTreeQueryKey = ['fs', 'tree', FS_BASE_KEYS.RANTNOTE, { depth: 2 }]

  // 获取 .rantnote/task 目录树
  const taskTreeQuery = useFsTreeQuery({
    base: FS_BASE_KEYS.RANTNOTE,
    depth: 2,
    enabled: !!vaultId
  })

  // 从目录树中提取 task 文件 (React Compiler 自动 memoize)
  const taskFiles = (() => {
    const root = taskTreeQuery.data as FsTreeNode | null
    if (!root?.children) return []

    const taskDir = root.children.find((child): child is FsTreeNode => {
      return (
        isFsTreeNode(child) && child.dir && (child.name === 'task' || child.path.endsWith('/task'))
      )
    })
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
  })()

  // 稳定的文件列表 key (用于 effect 依赖)
  const taskFilesKey = vaultId
    ? taskFiles
        .map((f) => f.path)
        .slice()
        .sort()
        .join('\n')
    : ''

  useEffect(() => {
    taskFilesRef.current = taskFiles
  }, [taskFiles])

  useEffect(() => {
    tasksRef.current = tasks
  }, [tasks])

  // 加载任务文件内容 (React Compiler 自动 memoize)
  const loadTasks = async (options?: { showSpinner?: boolean }) => {
    const showSpinner = options?.showSpinner ?? false
    const token = showSpinner ? (spinnerTokenRef.current += 1) : spinnerTokenRef.current

    log.debug('loadTasks-start', { showSpinner, token, vaultId })
    if (showSpinner && vaultId) setKanbanLoading(vaultId, true)

    try {
      const files = taskFilesRef.current
      if (!vaultId || files.length === 0) {
        log.debug('loadTasks-empty', { vaultId, filesLength: files.length })
        if (vaultId) {
          applyLoadedTasks(vaultId, [], { replaceOrder: true })
          setKanbanLoading(vaultId, false)
        }
        lastProjectIdRef.current = vaultId || null
        return
      }

      const FILE_TIMEOUT_MS = 8000

      const results = await Promise.allSettled(
        files.map(async (file) => {
          const { content } = await withTimeout(
            fetchFile({
              base: FS_BASE_KEYS.RANTNOTE,
              path: file.path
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
            vaultId,
            filePath: file?.path
          })
        }
      }

      if (failedCount > 0) {
        toast.error(t('workspace.kanban.loadFailed', { count: failedCount }))
      }

      const shouldReplace = lastProjectIdRef.current !== vaultId
      lastProjectIdRef.current = vaultId
      applyLoadedTasks(vaultId, loadedTasks, { replaceOrder: shouldReplace })
    } finally {
      log.debug('loadTasks-finally', {
        showSpinner,
        currentToken: spinnerTokenRef.current,
        expectedToken: token,
        vaultId
      })
      if (showSpinner && spinnerTokenRef.current === token) {
        if (vaultId) setKanbanLoading(vaultId, false)
      }
    }
  }

  // 刷新看板 (React Compiler 自动 memoize)
  const handleRefresh = async () => {
    if (!vaultId) return

    await queryClient.invalidateQueries({
      queryKey: taskTreeQueryKey
    })

    setTimeout(() => {
      void loadTasks({ showSpinner: true })
    }, 100)
  }

  // 首次/文件列表变化时加载任务列表
  useEffect(() => {
    if (!vaultId) return
    ensureKanban(vaultId)
    if (!taskFilesKey) {
      log.debug('useEffect-noTaskFiles')
      const currentState = useProjectKanbanStore.getState().projects[vaultId]
      if (!currentState || Object.keys(currentState.byId).length > 0 || currentState.loading) {
        applyLoadedTasks(vaultId, [], { replaceOrder: true })
        setKanbanLoading(vaultId, false)
      }
      lastProjectIdRef.current = vaultId
      return
    }
    const showSpinner = tasksRef.current.length === 0
    const currentTaskFiles = taskFilesRef.current
    log.debug('useEffect-loadTasks', { showSpinner, taskFilesLength: currentTaskFiles.length })
    void loadTasks({ showSpinner })
  }, [vaultId, taskFilesKey])

  // 更新任务状态 (React Compiler 自动 memoize)
  const updateTaskStatus = async (task: Task, newStatus: TaskStatus) => {
    if (!vaultId) return
    if (task.status === newStatus) return

    // 乐观更新
    applyTaskStatusLocal(vaultId, task.id, newStatus)

    try {
      const { content } = await fetchFile({
        base: FS_BASE_KEYS.RANTNOTE,
        path: task.filePath
      })

      const newContent = updateFrontmatter(content, 'status', newStatus)

      await (
        orpc.fs.write as {
          call: (opts: { base: string; path: string; content: string }) => Promise<{ ok: boolean }>
        }
      ).call({
        base: FS_BASE_KEYS.RANTNOTE,
        path: task.filePath,
        content: newContent
      })

      const columnLabel = TASK_COLUMNS.find((c) => c.id === newStatus)?.label
      toast.success(
        t('workspace.kanban.movedTo', { column: columnLabel ? t(columnLabel) : newStatus })
      )
    } catch (err) {
      // 回滚
      applyTaskStatusLocal(vaultId, task.id, task.status)
      toast.error(t('workspace.kanban.updateFailed'))
      log.error('task-status-update-failed', err instanceof Error ? err : undefined, {
        vaultId,
        filePath: task.filePath,
        fromStatus: task.status,
        toStatus: newStatus
      })
    }
  }

  // 创建新任务 (React Compiler 自动 memoize)
  const handleCreateTask = (params: {
    prompt: string
    status: TaskStatus
    priority: TaskPriority
    owner: string
  }) => {
    const fullPrompt = getTaskCreatePrompt({
      status: params.status,
      priority: params.priority,
      owner: params.owner,
      prompt: params.prompt
    })

    setSelectedProjectId(vaultId ?? null)
    setInitialPrompt(fullPrompt)
    openQuickAssistant()
  }

  // 删除任务 (React Compiler 自动 memoize)
  const handleDeleteTask = async (task: Task) => {
    if (!vaultId) return

    try {
      await orpc.fs.remove.call({
        base: FS_BASE_KEYS.RANTNOTE,
        path: task.filePath
      })

      toast.success(t('workspace.kanban.taskDeleted'))
      await handleRefresh()
    } catch (error) {
      console.error('Failed to delete task:', error)
      toast.error(t('workspace.kanban.deleteFailed'))
    }
  }

  return {
    tasks,
    loading,
    taskFiles,
    loadTasks,
    handleRefresh,
    updateTaskStatus,
    handleCreateTask,
    handleDeleteTask,
    tasksRef
  }
}
