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
  // 扁平列表（按 orderByStatus 派生）
  topics: Topic[]
  loading: boolean
  activeId: string | null
  lastOverId: string | null
}

export interface TopicPoolStoreState {
  projects: Record<string, TopicPoolProjectState>
  ensure: (projectId: string, initializer?: () => Partial<TopicPoolProjectState>) => void
  setLoading: (projectId: string, loading: boolean) => void
  // 从外部加载结果合并进 store
  applyLoadedTopics: (projectId: string, loaded: Topic[], opts?: { replaceOrder?: boolean }) => void
  // 乐观更新：仅更新实体的 status，并调整 orderByStatus
  applyTopicStatusLocal: (projectId: string, topicId: string, newStatus: TopicStatus) => void
  // 列内排序
  moveWithinStatus: (
    projectId: string,
    status: TopicStatus,
    activeId: string,
    overId: string
  ) => void
  // 跨列移动
  moveToStatus: (
    projectId: string,
    activeId: string,
    targetStatus: TopicStatus,
    overId?: string | null
  ) => void
  setActiveId: (projectId: string, id: string | null) => void
  setLastOverId: (projectId: string, id: string | null) => void
  reset: (projectId: string) => void
}

export const defaultTopicPoolProjectState = (): TopicPoolProjectState => ({
  topicsById: {},
  orderByStatus: createEmptyOrderByStatus(),
  topics: [],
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
      ensure: (projectId, initializer) =>
        set((state) => {
          const current = state.projects[projectId]
          if (current) {
            if (!initializer) return
            const patch = initializer() ?? {}
            Object.assign(current, patch)
            return
          }
          state.projects[projectId] = { ...defaultTopicPoolProjectState(), ...(initializer?.() ?? {}) }
        }),
      setLoading: (projectId, loading) =>
        set((state) => {
          const ws = state.projects[projectId]
          if (!ws) return
          ws.loading = loading
        }),
      applyLoadedTopics: (projectId, loaded, opts) =>
        set((state) => {
          const ws = state.projects[projectId]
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
          ws.topics = flattenTopics(ws.topicsById, ws.orderByStatus)
        }),
      applyTopicStatusLocal: (projectId, topicId, newStatus) =>
        set((state) => {
          const ws = state.projects[projectId]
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
          ws.topics = flattenTopics(ws.topicsById, ws.orderByStatus)
        }),
      moveWithinStatus: (projectId, status, activeId, overId) =>
        set((state) => {
          const ws = state.projects[projectId]
          if (!ws) return
          const ids = ws.orderByStatus[status]
          const from = ids.indexOf(activeId)
          const to = ids.indexOf(overId)
          if (from < 0 || to < 0 || from === to) return
          const [moved] = ids.splice(from, 1)
          ids.splice(to, 0, moved)
          ws.topics = flattenTopics(ws.topicsById, ws.orderByStatus)
        }),
      moveToStatus: (projectId, activeId, targetStatus, overId) =>
        set((state) => {
          const ws = state.projects[projectId]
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

          ws.topics = flattenTopics(ws.topicsById, ws.orderByStatus)
        }),
      setActiveId: (projectId, id) =>
        set((state) => {
          const ws = state.projects[projectId]
          if (!ws) return
          ws.activeId = id
        }),
      setLastOverId: (projectId, id) =>
        set((state) => {
          const ws = state.projects[projectId]
          if (!ws) return
          ws.lastOverId = id
        }),
      reset: (projectId) =>
        set((state) => {
          delete state.projects[projectId]
        })
    }))
  )
)
