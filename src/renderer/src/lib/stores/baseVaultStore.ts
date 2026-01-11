/**
 * Base Project Store Factory
 *
 * Provides common patterns for project-scoped Zustand stores.
 * Each project's state is isolated by vaultId.
 */

import { create, type StateCreator } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import { immer } from 'zustand/middleware/immer'
import type { Draft } from 'immer'

/**
 * Common state shape for all project-scoped stores
 */
export interface ProjectStoreState<T> {
  projects: Record<string, T>
  ensure: (vaultId: string, initializer?: () => Partial<T>) => void
  reset: (vaultId: string) => void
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
    set: (fn: (state: Draft<ProjectStoreState<T>>) => void) => void,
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
 *     setLoading: (vaultId, loading) => {
 *       set((state) => {
 *         const ws = state.projects[vaultId]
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
) {
  const { name, defaultState, additionalState } = options

  const storeCreator: StateCreator<
    ProjectStoreState<T>,
    [['zustand/subscribeWithSelector', never], ['zustand/immer', never]],
    []
  > = (set, get) => {
    const baseState: ProjectStoreState<T> = {
      projects: {},

      ensure: (vaultId, initializer) =>
        set((state) => {
          const current = state.projects[vaultId]
          if (current) {
            if (!initializer) return
            const patch = initializer() ?? {}
            Object.assign(current, patch)
            return
          }
          ;(state.projects as Record<string, T>)[vaultId] = { ...defaultState(), ...initializer?.() }
        }),

      reset: (vaultId) =>
        set((state) => {
          delete state.projects[vaultId]
        })
    }

    const additional = additionalState ? additionalState(set, get) : {}

    return {
      ...baseState,
      ...additional
    }
  }

  const store = create<ProjectStoreState<T>>()(
    subscribeWithSelector(immer(storeCreator))
  )

  // Set store name for debugging
  if (typeof window !== 'undefined') {
    ;(store as unknown as { name: string }).name = name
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
