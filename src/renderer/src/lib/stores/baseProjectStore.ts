/**
 * Base Project Store Factory
 *
 * Provides common patterns for project-scoped Zustand stores.
 * Each project's state is isolated by projectId.
 */

import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import { immer } from 'zustand/middleware/immer'

/**
 * Common state shape for all project-scoped stores
 */
export interface ProjectStoreState<T> {
  projects: Record<string, T>
  ensure: (projectId: string, initializer?: () => Partial<T>) => void
  reset: (projectId: string) => void
}

/**
 * Options for creating a project store
 */
export interface CreateProjectStoreOptions<T> {
  /**
   * Store name for debugging
   */
  name: string

  /**
   * Default state factory for each project
   */
  defaultState: () => T

  /**
   * Additional state methods beyond the base ones
   */
  additionalState?: (
    set: (
      fn: (state: ProjectStoreState<T>) => void | Partial<ProjectStoreState<T>>
    ) => void,
    get: () => ProjectStoreState<T>
  ) => Omit<ProjectStoreState<T>, 'projects' | 'ensure' | 'reset'>
}

/**
 * Create a project-scoped Zustand store with common patterns
 *
 * @example
 * ```typescript
 * interface KanbanProjectState {
 *   tasks: Task[]
 *   loading: boolean
 * }
 *
 * const useKanbanStore = createProjectStore<KanbanProjectState>({
 *   name: 'kanban',
 *   defaultState: () => ({ tasks: [], loading: true }),
 *   additionalState: (set, get) => ({
 *     setLoading: (projectId, loading) => {
 *       set((state) => {
 *         const ws = state.projects[projectId]
 *         if (!ws) return
 *         ws.loading = loading
 *       })
 *     }
 *   })
 * })
 * ```
 */
export function createProjectStore<T extends object>(
  options: CreateProjectStoreOptions<T>
): ReturnType<typeof create<ProjectStoreState<T>>> {
  const { name, defaultState, additionalState } = options

  const baseState: ProjectStoreState<T> = {
    projects: {},

    ensure: (projectId, initializer) =>
      set((state: ProjectStoreState<T>) => {
        const current = state.projects[projectId]
        if (current) {
          if (!initializer) return
          const patch = initializer() ?? {}
          Object.assign(current, patch)
          return
        }
        state.projects[projectId] = { ...defaultState(), ...initializer?.() }
      }),

    reset: (projectId) =>
      set((state: ProjectStoreState<T>) => {
        delete state.projects[projectId]
      })
  }

  const additional = additionalState ? additionalState(set, get as () => ProjectStoreState<T>) : {}

  const store = create<ProjectStoreState<T>>()(
    subscribeWithSelector(
      immer<ProjectStoreState<T>>((_set) => ({
        ...baseState,
        ...additional
      }))
    )
  )

  // Set store name for debugging
  if (typeof window !== 'undefined') {
    ;(store as { name: string }).name = name
  }

  return store
}

/**
 * Helper to get a stable empty array reference
 * Use this to avoid unnecessary re-renders when state is undefined
 */
export function createEmptyArray<T>(): T[] {
  return []
}
