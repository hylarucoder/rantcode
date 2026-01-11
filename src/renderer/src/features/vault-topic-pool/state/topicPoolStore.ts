import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import { immer } from 'zustand/middleware/immer'
import type { Topic, TopicStatus } from '@/features/workspace/types'

const TOPIC_STATUSES: TopicStatus[] = ['idea', 'validated', 'scheduled', 'in-progress', 'published', 'archived']

function createEmptyOrderByStatus(): Record<TopicStatus, string[]> {
  return {
    idea: [],
    validated: [],
    scheduled: [],
    'in-progress': [],
    published: [],
    archived: []
  }
}

function flattenTopics(
  topicsById: Record<string, Topic>,
  orderByStatus: Record<TopicStatus, string[]>
): Topic[] {
  const out: Topic[] = []
  for (const status of TOPIC_STATUSES) {
    const ids = orderByStatus[status]
    for (const id of ids) {
      const t = topicsById[id]
      if (t) out.push(t)
    }
  }
  return out
}



export type TopicPoolProjectState = {
  // 选题实体
  topicsById: Record<string, Topic>
  // 每列的顺序
  orderByStatus: Record<TopicStatus, string[]>
  // Note: flat topic list is now computed via selector (selectProjectTopics)
  loading: boolean
  activeId: string | null
  lastOverId: string | null
}

export interface TopicPoolStoreState {
  projects: Record<string, TopicPoolProjectState>
  ensure: (vaultId: string, initializer?: () => Partial<TopicPoolProjectState>) => void
  setLoading: (vaultId: string, loading: boolean) => void
  // 从外部加载结果合并进 store
  applyLoadedTopics: (vaultId: string, loaded: Topic[], opts?: { replaceOrder?: boolean }) => void
  // 乐观更新：仅更新实体的 status，并调整 orderByStatus
  applyTopicStatusLocal: (vaultId: string, topicId: string, newStatus: TopicStatus) => void
  // 乐观更新：添加新选题
  addTopicLocal: (vaultId: string, topic: Topic) => void
  // 乐观更新：更新选题
  updateTopicLocal: (vaultId: string, topicId: string, updates: Partial<Topic>) => void
  // 移除选题
  removeTopicLocal: (vaultId: string, topicId: string) => void
  // 列内排序
  moveWithinStatus: (
    vaultId: string,
    status: TopicStatus,
    activeId: string,
    overId: string
  ) => void
  // 跨列移动
  moveToStatus: (
    vaultId: string,
    activeId: string,
    targetStatus: TopicStatus,
    overId?: string | null
  ) => void
  setActiveId: (vaultId: string, id: string | null) => void
  setLastOverId: (vaultId: string, id: string | null) => void
  reset: (vaultId: string) => void
}

export const defaultTopicPoolProjectState = (): TopicPoolProjectState => ({
  topicsById: {},
  orderByStatus: createEmptyOrderByStatus(),
  loading: true,
  activeId: null,
  lastOverId: null
})

// 稳定空数组
export const EMPTY_TOPICS: Topic[] = []

export const useTopicPoolStore = create<TopicPoolStoreState>()(
  subscribeWithSelector(
    immer<TopicPoolStoreState>((set) => ({
      projects: {},
      ensure: (vaultId, initializer) => {
        // Check if project exists before calling set() to avoid unnecessary updates
        const current = useTopicPoolStore.getState().projects[vaultId]
        if (current && !initializer) return
        set((state) => {
          const existing = state.projects[vaultId]
          if (existing) {
            if (!initializer) return
            const patch = initializer() ?? {}
            Object.assign(existing, patch)
            return
          }
          state.projects[vaultId] = { ...defaultTopicPoolProjectState(), ...initializer?.() }
        })
      },
      setLoading: (vaultId, loading) => {
        // Check if update is needed to avoid unnecessary set()
        const ws = useTopicPoolStore.getState().projects[vaultId]
        if (!ws || ws.loading === loading) return
        set((state) => {
          const s = state.projects[vaultId]
          if (!s) return
          s.loading = loading
        })
      },
      applyLoadedTopics: (vaultId, loaded, opts) => {
        // Skip if loading empty list and current state is already empty
        const currentWs = useTopicPoolStore.getState().projects[vaultId]
        if (loaded.length === 0 && currentWs && Object.keys(currentWs.topicsById).length === 0) {
          return
        }
        set((state) => {
          const ws = state.projects[vaultId]
          if (!ws) return

          const replaceOrder = opts?.replaceOrder ?? false
          const loadedById: Record<string, Topic> = {}
          for (const t of loaded) loadedById[t.id] = t

          ws.topicsById = loadedById

          const nextOrder = createEmptyOrderByStatus()
          if (replaceOrder) {
            for (const t of loaded) {
              nextOrder[t.status].push(t.id)
            }
          } else {
            for (const status of TOPIC_STATUSES) {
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
      applyTopicStatusLocal: (vaultId, topicId, newStatus) =>
        set((state) => {
          const ws = state.projects[vaultId]
          if (!ws) return
          const topic = ws.topicsById[topicId]
          if (!topic) return
          if (topic.status === newStatus) return

          // 从所有列移除
          for (const status of TOPIC_STATUSES) {
            const ids = ws.orderByStatus[status]
            const idx = ids.indexOf(topicId)
            if (idx >= 0) ids.splice(idx, 1)
          }
          topic.status = newStatus
          ws.orderByStatus[newStatus].push(topicId)
        }),
      addTopicLocal: (vaultId, topic) =>
        set((state) => {
          const ws = state.projects[vaultId]
          if (!ws) return
          ws.topicsById[topic.id] = topic
          const ids = ws.orderByStatus[topic.status]
          if (!ids.includes(topic.id)) {
            ids.push(topic.id)
          }
        }),
      updateTopicLocal: (vaultId, topicId, updates) =>
        set((state) => {
          const ws = state.projects[vaultId]
          if (!ws) return
          const topic = ws.topicsById[topicId]
          if (!topic) return

          const oldStatus = topic.status
          const newStatus = updates.status

          // 更新选题对象
          Object.assign(topic, updates)

          // 如果状态改变了，更新 orderByStatus
          if (newStatus && newStatus !== oldStatus) {
            // 从旧状态列中移除
            const oldIds = ws.orderByStatus[oldStatus]
            const oldIdx = oldIds.indexOf(topicId)
            if (oldIdx >= 0) oldIds.splice(oldIdx, 1)

            // 添加到新状态列
            const newIds = ws.orderByStatus[newStatus]
            if (!newIds.includes(topicId)) {
              newIds.push(topicId)
            }
          }
        }),
      removeTopicLocal: (vaultId, topicId) =>
        set((state) => {
          const ws = state.projects[vaultId]
          if (!ws) return
          delete ws.topicsById[topicId]
          for (const status of TOPIC_STATUSES) {
            const ids = ws.orderByStatus[status]
            const idx = ids.indexOf(topicId)
            if (idx >= 0) ids.splice(idx, 1)
          }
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
          const topic = ws.topicsById[activeId]
          if (!topic) return

          // 从所有列移除
          for (const status of TOPIC_STATUSES) {
            const ids = ws.orderByStatus[status]
            const idx = ids.indexOf(activeId)
            if (idx >= 0) ids.splice(idx, 1)
          }

          topic.status = targetStatus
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

/**
 * Memoized selector cache per vaultId to maintain referential stability.
 * This prevents creating new selector functions on each render.
 */
const selectorCache = new Map<string, (state: TopicPoolStoreState) => Topic[]>()

// Cache for memoized topic lists to prevent infinite re-renders
const topicListCache = new Map<string, {
  topicsById: Record<string, Topic>
  orderByStatus: Record<TopicStatus, string[]>
  result: Topic[]
}>()

/**
 * Selector to compute flat topic list from topicsById and orderByStatus.
 * This is computed on-demand rather than stored, eliminating state inconsistency risk.
 * The selector is memoized per vaultId to maintain stable function references.
 */
export function selectProjectTopics(vaultId: string | undefined): (state: TopicPoolStoreState) => Topic[] {
  if (!vaultId) return () => EMPTY_TOPICS

  let cached = selectorCache.get(vaultId)
  if (!cached) {
    cached = (state: TopicPoolStoreState): Topic[] => {
      const project = state.projects[vaultId]
      if (!project) return EMPTY_TOPICS

      const cacheEntry = topicListCache.get(vaultId)
      if (cacheEntry && cacheEntry.topicsById === project.topicsById && cacheEntry.orderByStatus === project.orderByStatus) {
        return cacheEntry.result
      }

      const result = flattenTopics(project.topicsById, project.orderByStatus)
      topicListCache.set(vaultId, {
        topicsById: project.topicsById,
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
export function selectProjectLoading(vaultId: string | undefined): (state: TopicPoolStoreState) => boolean {
  return (state) =>
    vaultId ? (state.projects[vaultId]?.loading ?? true) : true
}

/**
 * Helper selector to get activeId for a project
 */
export function selectProjectActiveId(vaultId: string | undefined): (state: TopicPoolStoreState) => string | null {
  return (state) =>
    vaultId ? (state.projects[vaultId]?.activeId ?? null) : null
}
