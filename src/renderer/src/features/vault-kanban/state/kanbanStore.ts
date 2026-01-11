import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import { immer } from 'zustand/middleware/immer'
import type { Task, TaskStatus } from '@shared/schemas/task'

const STATUSES: TaskStatus[] = ['backlog', 'todo', 'doing', 'in-review', 'done', 'canceled']

function createEmptyOrderByStatus(): Record<TaskStatus, string[]> {
  return {
    backlog: [],
    todo: [],
    doing: [],
    'in-review': [],
    done: [],
    canceled: []
  }
}

function flattenTasks(
  tasksById: Record<string, Task>,
  orderByStatus: Record<TaskStatus, string[]>
): Task[] {
  const out: Task[] = []
  for (const status of STATUSES) {
    const ids = orderByStatus[status]
    for (const id of ids) {
      const t = tasksById[id]
      if (t) out.push(t)
    }
  }
  return out
}

export type KanbanProjectState = {
  // 任务实体（仅内存）
  tasksById: Record<string, Task>
  // 每列的顺序（仅内存，默认不持久化）
  orderByStatus: Record<TaskStatus, string[]>
  // Note: flat task list is now computed via selector (selectProjectTasks)
  loading: boolean
  activeId: string | null
  lastOverId: string | null
}

export interface KanbanStoreState {
  projects: Record<string, KanbanProjectState>
  ensure: (vaultId: string, initializer?: () => Partial<KanbanProjectState>) => void
  setLoading: (vaultId: string, loading: boolean) => void
  // 从外部加载结果合并进 store：更新 tasksById，并尽量保留 orderByStatus（内存顺序）
  applyLoadedTasks: (vaultId: string, loaded: Task[], opts?: { replaceOrder?: boolean }) => void
  // 乐观更新：仅更新实体的 status，并调整 orderByStatus（插到该列末尾）
  applyTaskStatusLocal: (vaultId: string, taskId: string, newStatus: TaskStatus) => void
  // 列内排序
  moveWithinStatus: (
    vaultId: string,
    status: TaskStatus,
    activeId: string,
    overId: string
  ) => void
  // 跨列移动：插到目标列（overId 前，若 overId 不存在则末尾）
  moveToStatus: (
    vaultId: string,
    activeId: string,
    targetStatus: TaskStatus,
    overId?: string | null
  ) => void
  setActiveId: (vaultId: string, id: string | null) => void
  setLastOverId: (vaultId: string, id: string | null) => void
  reset: (vaultId: string) => void
}

export const defaultKanbanProjectState = (): KanbanProjectState => ({
  tasksById: {},
  orderByStatus: createEmptyOrderByStatus(),
  loading: true,
  activeId: null,
  lastOverId: null
})

// 稳定空数组，避免 selector 在未初始化时返回新引用导致不必要的重渲染
export const EMPTY_TASKS: Task[] = []

export const useProjectKanbanStore = create<KanbanStoreState>()(
  subscribeWithSelector(
    immer((set) => ({
      projects: {},
      ensure: (vaultId, initializer) => {
        // 先检查项目是否已存在，避免不必要的 set() 调用
        const current = useProjectKanbanStore.getState().projects[vaultId]
        if (current && !initializer) return
        set((state) => {
          const existing = state.projects[vaultId]
          if (existing) {
            if (!initializer) return
            const patch = initializer() ?? {}
            Object.assign(existing, patch)
            return
          }
          state.projects[vaultId] = { ...defaultKanbanProjectState(), ...initializer?.() }
        })
      },
      setLoading: (vaultId, loading) => {
        // 检查是否需要更新，避免不必要的 set()
        const ws = useProjectKanbanStore.getState().projects[vaultId]
        if (!ws || ws.loading === loading) return
        set((state) => {
          const s = state.projects[vaultId]
          if (!s) return
          s.loading = loading
        })
      },
      applyLoadedTasks: (vaultId, loaded, opts) => {
        // 如果加载的是空列表且当前已经是空状态，则跳过更新
        const currentWs = useProjectKanbanStore.getState().projects[vaultId]
        if (loaded.length === 0 && currentWs && Object.keys(currentWs.tasksById).length === 0) {
          return
        }
        set((state) => {
          const ws = state.projects[vaultId]
          if (!ws) return

          const replaceOrder = opts?.replaceOrder ?? false
          const loadedById: Record<string, Task> = {}
          for (const t of loaded) {
            loadedById[t.id] = t
          }

          ws.tasksById = loadedById

          const nextOrder = createEmptyOrderByStatus()
          if (replaceOrder) {
            // 直接用 loaded 的顺序作为 order（按其 status 分组）
            for (const t of loaded) {
              nextOrder[t.status].push(t.id)
            }
          } else {
            // 保留现有顺序：先过滤掉已消失/已换列的 id，再 append 新 id
            for (const status of STATUSES) {
              const prevIds = ws.orderByStatus[status] ?? []
              for (const id of prevIds) {
                const t = loadedById[id]
                if (t && t.status === status) nextOrder[status].push(id)
              }
            }
            for (const t of loaded) {
              const ids = nextOrder[t.status]
              if (!ids.includes(t.id)) ids.push(t.id)
            }
          }

          ws.orderByStatus = nextOrder
        })
      },
      applyTaskStatusLocal: (vaultId, taskId, newStatus) =>
        set((state) => {
          const ws = state.projects[vaultId]
          if (!ws) return
          const task = ws.tasksById[taskId]
          if (!task) return
          if (task.status === newStatus) return

          // 从所有列移除（防御）
          for (const status of STATUSES) {
            const ids = ws.orderByStatus[status]
            const idx = ids.indexOf(taskId)
            if (idx >= 0) ids.splice(idx, 1)
          }
          task.status = newStatus
          ws.orderByStatus[newStatus].push(taskId)
        }),
      moveWithinStatus: (vaultId, status, activeId, overId) =>
        set((state) => {
          const ws = state.projects[vaultId]
          if (!ws) return
          const ids = ws.orderByStatus[status]
          const from = ids.indexOf(activeId)
          const to = ids.indexOf(overId)
          if (from < 0 || to < 0 || from === to) return
          const [moved] = ids.splice(from, 1)
          ids.splice(to, 0, moved)
        }),
      moveToStatus: (vaultId, activeId, targetStatus, overId) =>
        set((state) => {
          const ws = state.projects[vaultId]
          if (!ws) return
          const task = ws.tasksById[activeId]
          if (!task) return

          // 从所有列移除
          for (const status of STATUSES) {
            const ids = ws.orderByStatus[status]
            const idx = ids.indexOf(activeId)
            if (idx >= 0) ids.splice(idx, 1)
          }

          task.status = targetStatus
          const targetIds = ws.orderByStatus[targetStatus]
          if (overId) {
            const overIndex = targetIds.indexOf(overId)
            if (overIndex >= 0) {
              targetIds.splice(overIndex, 0, activeId)
            } else {
              targetIds.push(activeId)
            }
          } else {
            targetIds.push(activeId)
          }

          ws.orderByStatus = { ...ws.orderByStatus, [targetStatus]: targetIds }
        }),
      setActiveId: (vaultId, id) =>
        set((state) => {
          const ws = state.projects[vaultId]
          if (!ws) return
          ws.activeId = id
        }),
      setLastOverId: (vaultId, id) =>
        set((state) => {
          const ws = state.projects[vaultId]
          if (!ws) return
          ws.lastOverId = id
        }),
      reset: (vaultId) =>
        set((state) => {
          delete state.projects[vaultId]
        })
    }))
  )
)

// Cache for memoized task lists to prevent infinite re-renders
// Key: vaultId, Value: { tasksById, orderByStatus, result }
const taskListCache = new Map<string, {
  tasksById: Record<string, Task>
  orderByStatus: Record<TaskStatus, string[]>
  result: Task[]
}>()

/**
 * Memoized selector cache per vaultId to maintain referential stability.
 * This prevents creating new selector functions on each render.
 */
const selectorCache = new Map<string, (state: KanbanStoreState) => Task[]>()

/**
 * Selector to compute flat task list from tasksById and orderByStatus.
 * This is computed on-demand rather than stored, eliminating state inconsistency risk.
 *
 * IMPORTANT: Both the selector function AND the result are memoized.
 * - Selector function is cached per vaultId to prevent unstable references
 * - Result is cached to prevent infinite re-renders from useSyncExternalStore
 */
export function selectProjectTasks(vaultId: string | undefined): (state: KanbanStoreState) => Task[] {
  if (!vaultId) return () => EMPTY_TASKS

  let cached = selectorCache.get(vaultId)
  if (!cached) {
    cached = (state: KanbanStoreState): Task[] => {
      const project = state.projects[vaultId]
      if (!project) return EMPTY_TASKS

      const cacheEntry = taskListCache.get(vaultId)
      if (cacheEntry && cacheEntry.tasksById === project.tasksById && cacheEntry.orderByStatus === project.orderByStatus) {
        return cacheEntry.result
      }

      const result = flattenTasks(project.tasksById, project.orderByStatus)
      taskListCache.set(vaultId, {
        tasksById: project.tasksById,
        orderByStatus: project.orderByStatus,
        result
      })
      return result
    }
    selectorCache.set(vaultId, cached)
  }
  return cached
}

/**
 * Helper selector to get loading state for a project
 */
export function selectProjectLoading(vaultId: string | undefined): (state: KanbanStoreState) => boolean {
  return (state) =>
    vaultId ? (state.projects[vaultId]?.loading ?? true) : true
}

/**
 * Helper selector to get activeId for a project
 */
export function selectProjectActiveId(vaultId: string | undefined): (state: KanbanStoreState) => string | null {
  return (state) =>
    vaultId ? (state.projects[vaultId]?.activeId ?? null) : null
}
