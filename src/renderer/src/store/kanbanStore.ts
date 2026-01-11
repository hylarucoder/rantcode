/**
 * Kanban Store for Task Management
 *
 * Uses the generic createKanbanStore factory for core functionality.
 * This file contains Task-specific configuration, type exports, and
 * backward-compatible method aliases.
 */

import type { Task, TaskStatus } from '@shared/schemas/task'
import {
  createKanbanStore,
  type KanbanProjectState as BaseKanbanProjectState,
  type KanbanStoreState as BaseKanbanStoreState
} from './createKanbanStore'

// ============================================================================
// Configuration
// ============================================================================

const TASK_STATUSES: readonly TaskStatus[] = [
  'backlog',
  'todo',
  'doing',
  'in-review',
  'done',
  'canceled'
] as const

// ============================================================================
// Additional Actions for Backward Compatibility
// ============================================================================

interface KanbanAdditionalActions {
  /** Alias for applyLoaded - backward compatibility */
  applyLoadedTasks: (vaultId: string, items: Task[], opts?: { replaceOrder?: boolean }) => void
  /** Alias for applyStatusLocal - backward compatibility */
  applyTaskStatusLocal: (vaultId: string, taskId: string, newStatus: TaskStatus) => void
  // Index signature for Record<string, unknown> compatibility
  [key: string]: unknown
}

// ============================================================================
// Store Creation
// ============================================================================

const kanbanStore = createKanbanStore<Task, TaskStatus, KanbanAdditionalActions>({
  name: 'kanban',
  statuses: TASK_STATUSES,
  getStatus: (task) => task.status,
  setStatus: (task, status) => {
    task.status = status
  },
  additionalActions: (_set, get) => ({
    // Backward-compatible aliases
    applyLoadedTasks: (vaultId: string, items: Task[], opts?: { replaceOrder?: boolean }) => {
      // Delegate to the base applyLoaded method
      const store = get() as BaseKanbanStoreState<Task, TaskStatus>
      store.applyLoaded(vaultId, items, opts)
    },
    applyTaskStatusLocal: (vaultId: string, taskId: string, newStatus: TaskStatus) => {
      // Delegate to the base applyStatusLocal method
      const store = get() as BaseKanbanStoreState<Task, TaskStatus>
      store.applyStatusLocal(vaultId, taskId, newStatus)
    }
  })
})

// ============================================================================
// Exports
// ============================================================================

/** Zustand store hook */
export const useProjectKanbanStore = kanbanStore.useStore

/** Default project state factory */
export const defaultKanbanProjectState = kanbanStore.defaultProjectState

/** Stable empty array reference */
export const EMPTY_TASKS = kanbanStore.EMPTY_ITEMS

/** Memoized selector for flat task list */
export const selectProjectTasks = kanbanStore.selectItems

/** Memoized selector for loading state */
export const selectProjectLoading = kanbanStore.selectLoading

/** Memoized selector for activeId */
export const selectProjectActiveId = kanbanStore.selectActiveId

// ============================================================================
// Type Exports
// ============================================================================

/** Per-project kanban state (Task-specialized) */
export type KanbanProjectState = BaseKanbanProjectState<Task, TaskStatus>

/** Full kanban store state (Task-specialized) */
export type KanbanStoreState = BaseKanbanStoreState<Task, TaskStatus> & KanbanAdditionalActions
