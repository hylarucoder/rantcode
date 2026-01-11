/**
 * Topic Pool Store for Topic Management
 *
 * Uses the generic createKanbanStore factory for core functionality.
 * This file contains Topic-specific configuration, additional actions
 * (addTopicLocal, updateTopicLocal, removeTopicLocal), and backward-compatible aliases.
 */

import type { Topic, TopicStatus } from '@/features/workspace/types'
import {
  createKanbanStore,
  type KanbanProjectState as BaseKanbanProjectState,
  type KanbanStoreState as BaseKanbanStoreState
} from './createKanbanStore'

// ============================================================================
// Configuration
// ============================================================================

const TOPIC_STATUSES: readonly TopicStatus[] = [
  'idea',
  'validated',
  'scheduled',
  'in-progress',
  'published',
  'archived'
] as const

// ============================================================================
// Additional Actions Type
// ============================================================================

interface TopicPoolAdditionalActions {
  /** Add a new topic locally (optimistic) */
  addTopicLocal: (vaultId: string, topic: Topic) => void
  /** Update a topic locally (optimistic) */
  updateTopicLocal: (vaultId: string, topicId: string, updates: Partial<Topic>) => void
  /** Remove a topic locally (optimistic) */
  removeTopicLocal: (vaultId: string, topicId: string) => void
  /** Alias for applyLoaded - backward compatibility */
  applyLoadedTopics: (vaultId: string, items: Topic[], opts?: { replaceOrder?: boolean }) => void
  /** Alias for applyStatusLocal - backward compatibility */
  applyTopicStatusLocal: (vaultId: string, topicId: string, newStatus: TopicStatus) => void
  // Index signature for Record<string, unknown> compatibility
  [key: string]: unknown
}

// ============================================================================
// Store Creation
// ============================================================================

const topicPoolStore = createKanbanStore<Topic, TopicStatus, TopicPoolAdditionalActions>({
  name: 'topic-pool',
  statuses: TOPIC_STATUSES,
  getStatus: (topic) => topic.status,
  setStatus: (topic, status) => {
    topic.status = status
  },
  additionalActions: (set, get, { statuses }) => ({
    addTopicLocal: (vaultId: string, topic: Topic) =>
      set((state) => {
        const ws = state.projects[vaultId]
        if (!ws) return
        ws.byId[topic.id] = topic
        const ids = ws.orderByStatus[topic.status]
        if (!ids.includes(topic.id)) {
          ids.push(topic.id)
        }
      }),

    updateTopicLocal: (vaultId: string, topicId: string, updates: Partial<Topic>) =>
      set((state) => {
        const ws = state.projects[vaultId]
        if (!ws) return
        const topic = ws.byId[topicId]
        if (!topic) return

        const oldStatus = topic.status
        const newStatus = updates.status

        // Update the topic object
        Object.assign(topic, updates)

        // If status changed, update orderByStatus
        if (newStatus && newStatus !== oldStatus) {
          // Remove from old status
          const oldIds = ws.orderByStatus[oldStatus]
          const oldIdx = oldIds.indexOf(topicId)
          if (oldIdx >= 0) oldIds.splice(oldIdx, 1)

          // Add to new status
          const newIds = ws.orderByStatus[newStatus]
          if (!newIds.includes(topicId)) {
            newIds.push(topicId)
          }
        }
      }),

    removeTopicLocal: (vaultId: string, topicId: string) =>
      set((state) => {
        const ws = state.projects[vaultId]
        if (!ws) return
        delete ws.byId[topicId]
        for (const status of statuses) {
          const ids = ws.orderByStatus[status]
          const idx = ids.indexOf(topicId)
          if (idx >= 0) ids.splice(idx, 1)
        }
      }),

    // Backward-compatible aliases
    applyLoadedTopics: (vaultId: string, items: Topic[], opts?: { replaceOrder?: boolean }) => {
      const store = get() as BaseKanbanStoreState<Topic, TopicStatus>
      store.applyLoaded(vaultId, items, opts)
    },
    applyTopicStatusLocal: (vaultId: string, topicId: string, newStatus: TopicStatus) => {
      const store = get() as BaseKanbanStoreState<Topic, TopicStatus>
      store.applyStatusLocal(vaultId, topicId, newStatus)
    }
  })
})

// ============================================================================
// Exports
// ============================================================================

/** Zustand store hook */
export const useTopicPoolStore = topicPoolStore.useStore

/** Default project state factory */
export const defaultTopicPoolProjectState = topicPoolStore.defaultProjectState

/** Stable empty array reference */
export const EMPTY_TOPICS = topicPoolStore.EMPTY_ITEMS

/** Memoized selector for flat topic list */
export const selectProjectTopics = topicPoolStore.selectItems

/** Memoized selector for loading state */
export const selectProjectLoading = topicPoolStore.selectLoading

/** Memoized selector for activeId */
export const selectProjectActiveId = topicPoolStore.selectActiveId

// ============================================================================
// Type Exports
// ============================================================================

/** Per-project topic pool state */
export type TopicPoolProjectState = BaseKanbanProjectState<Topic, TopicStatus>

/** Full store state */
export type TopicPoolStoreState = BaseKanbanStoreState<Topic, TopicStatus> & TopicPoolAdditionalActions
