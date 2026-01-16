/**
 * Kanban Store for Task Management
 *
 * Uses the generic createKanbanStore factory for core functionality.
 * This file contains Task-specific configuration and type exports.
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
// Store Creation
// ============================================================================

const kanbanStore = createKanbanStore<Task, TaskStatus>({
  name: 'kanban',
  statuses: TASK_STATUSES,
  getStatus: (task) => task.status,
  setStatus: (task, status) => {
    task.status = status
  }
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
export type KanbanStoreState = BaseKanbanStoreState<Task, TaskStatus>
