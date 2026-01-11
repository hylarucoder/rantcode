/**
 * Generic Kanban Store Factory
 *
 * Creates a Zustand store for managing entity-based kanban boards with:
 * - Project (vault) isolation via `projects: Record<string, ProjectState>`
 * - Entity storage with normalized `byId` + `orderByStatus` structure
 * - Optimistic updates for drag-and-drop operations
 * - Memoized selectors with proper cache invalidation
 *
 * This factory eliminates ~400 lines of code duplication between
 * kanbanStore (Tasks) and topicPoolStore (Topics).
 */

import { create, type StoreApi, type UseBoundStore } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import { immer } from 'zustand/middleware/immer'

// ============================================================================
// Types
// ============================================================================

/**
 * Base entity type - must have `id` property
 */
export interface KanbanEntity {
  id: string
}

/**
 * Per-project state shape
 */
export interface KanbanProjectState<TEntity, TStatus extends string> {
  /** Entities indexed by ID */
  byId: Record<string, TEntity>
  /** Ordered IDs per status column */
  orderByStatus: Record<TStatus, string[]>
  /** Loading state */
  loading: boolean
  /** Currently dragging entity ID */
  activeId: string | null
  /** Last hovered entity ID during drag */
  lastOverId: string | null
}

/**
 * Base store state with common actions
 */
export interface KanbanStoreState<TEntity, TStatus extends string> {
  projects: Record<string, KanbanProjectState<TEntity, TStatus>>

  // Lifecycle
  ensure: (vaultId: string, initializer?: () => Partial<KanbanProjectState<TEntity, TStatus>>) => void
  reset: (vaultId: string) => void
  setLoading: (vaultId: string, loading: boolean) => void

  // Data operations
  applyLoaded: (vaultId: string, items: TEntity[], opts?: { replaceOrder?: boolean }) => void
  applyStatusLocal: (vaultId: string, itemId: string, newStatus: TStatus) => void

  // Drag-and-drop
  moveWithinStatus: (vaultId: string, status: TStatus, activeId: string, overId: string) => void
  moveToStatus: (vaultId: string, activeId: string, targetStatus: TStatus, overId?: string | null) => void
  setActiveId: (vaultId: string, id: string | null) => void
  setLastOverId: (vaultId: string, id: string | null) => void
}

/**
 * Configuration for creating a kanban store
 */
export interface CreateKanbanStoreOptions<TEntity extends KanbanEntity, TStatus extends string> {
  /** Store name for debugging */
  name: string
  /** All possible status values in column order */
  statuses: readonly TStatus[]
  /** Get status from entity */
  getStatus: (entity: TEntity) => TStatus
  /** Set status on entity (mutates the entity) */
  setStatus: (entity: TEntity, status: TStatus) => void
  /**
   * Additional actions beyond base kanban operations.
   * Use this for entity-specific methods like addLocal, updateLocal, removeLocal.
   */
  additionalActions?: (
    set: (fn: (state: KanbanStoreState<TEntity, TStatus>) => void) => void,
    get: () => KanbanStoreState<TEntity, TStatus>,
    options: { statuses: readonly TStatus[]; getStatus: (entity: TEntity) => TStatus }
  ) => Record<string, unknown>
}

/**
 * Result type from createKanbanStore
 */
export type KanbanStoreResult<
  TEntity extends KanbanEntity,
  TStatus extends string,
  TExtra extends Record<string, unknown> = Record<string, never>
> = {
  /** The Zustand store hook */
  useStore: UseBoundStore<StoreApi<KanbanStoreState<TEntity, TStatus> & TExtra>>
  /** Default project state factory */
  defaultProjectState: () => KanbanProjectState<TEntity, TStatus>
  /** Stable empty array reference */
  EMPTY_ITEMS: TEntity[]
  /** Memoized selector for flat item list */
  selectItems: (vaultId: string | undefined) => (state: KanbanStoreState<TEntity, TStatus> & TExtra) => TEntity[]
  /** Memoized selector for loading state */
  selectLoading: (vaultId: string | undefined) => (state: KanbanStoreState<TEntity, TStatus> & TExtra) => boolean
  /** Memoized selector for activeId */
  selectActiveId: (vaultId: string | undefined) => (state: KanbanStoreState<TEntity, TStatus> & TExtra) => string | null
}

// ============================================================================
// Implementation
// ============================================================================

/**
 * Create an empty orderByStatus record
 */
function createEmptyOrderByStatus<TStatus extends string>(
  statuses: readonly TStatus[]
): Record<TStatus, string[]> {
  const result = {} as Record<TStatus, string[]>
  for (const status of statuses) {
    result[status] = []
  }
  return result
}

/**
 * Flatten entities from byId + orderByStatus into ordered array
 */
function flattenItems<TEntity, TStatus extends string>(
  byId: Record<string, TEntity>,
  orderByStatus: Record<TStatus, string[]>,
  statuses: readonly TStatus[]
): TEntity[] {
  const out: TEntity[] = []
  for (const status of statuses) {
    const ids = orderByStatus[status]
    for (const id of ids) {
      const item = byId[id]
      if (item) out.push(item)
    }
  }
  return out
}

/**
 * Create a kanban-style Zustand store
 */
export function createKanbanStore<
  TEntity extends KanbanEntity,
  TStatus extends string,
  TExtra extends Record<string, unknown> = Record<string, never>
>(
  options: CreateKanbanStoreOptions<TEntity, TStatus>
): KanbanStoreResult<TEntity, TStatus, TExtra> {
  const { statuses, getStatus, setStatus, additionalActions } = options

  // Stable empty array
  const EMPTY_ITEMS: TEntity[] = []

  // Default project state factory
  const defaultProjectState = (): KanbanProjectState<TEntity, TStatus> => ({
    byId: {},
    orderByStatus: createEmptyOrderByStatus(statuses),
    loading: true,
    activeId: null,
    lastOverId: null
  })

  // Selector caches
  const itemsSelectorCache = new Map<string, (state: KanbanStoreState<TEntity, TStatus> & TExtra) => TEntity[]>()
  const loadingSelectorCache = new Map<string, (state: KanbanStoreState<TEntity, TStatus> & TExtra) => boolean>()
  const activeIdSelectorCache = new Map<string, (state: KanbanStoreState<TEntity, TStatus> & TExtra) => string | null>()

  // Result cache for items selector (prevents infinite re-renders)
  const itemsResultCache = new Map<
    string,
    { byId: Record<string, TEntity>; orderByStatus: Record<TStatus, string[]>; result: TEntity[] }
  >()

  // Type alias for the full state
  type FullState = KanbanStoreState<TEntity, TStatus> & TExtra

  // Create the store
  // Note: We use `any` in set callbacks to work around Immer's complex Draft<T> types
  // when used with generic type parameters. The runtime behavior is correct.
  const useStore = create<FullState>()(
    subscribeWithSelector(
      immer((set, get) => {
        const baseState: KanbanStoreState<TEntity, TStatus> = {
          projects: {},

          ensure: (vaultId, initializer) => {
            // Check before set() to avoid unnecessary updates
            const current = get().projects[vaultId]
            if (current && !initializer) return

            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            set((state: any) => {
              const existing = state.projects[vaultId]
              if (existing) {
                if (!initializer) return
                const patch = initializer() ?? {}
                Object.assign(existing, patch)
                return
              }
              state.projects[vaultId] = {
                ...defaultProjectState(),
                ...initializer?.()
              }
            })
          },

          reset: (vaultId) =>
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            set((state: any) => {
              delete state.projects[vaultId]
            }),

          setLoading: (vaultId, loading) => {
            const ws = get().projects[vaultId]
            if (!ws || ws.loading === loading) return

            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            set((state: any) => {
              const s = state.projects[vaultId]
              if (!s) return
              s.loading = loading
            })
          },

          applyLoaded: (vaultId, items, opts) => {
            // Skip if loading empty and current is already empty
            const currentWs = get().projects[vaultId]
            if (items.length === 0 && currentWs && Object.keys(currentWs.byId).length === 0) {
              return
            }

            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            set((state: any) => {
              const ws = state.projects[vaultId]
              if (!ws) return

              const replaceOrder = opts?.replaceOrder ?? false
              const loadedById: Record<string, TEntity> = {}
              for (const item of items) {
                loadedById[item.id] = item
              }

              ws.byId = loadedById

              const nextOrder = createEmptyOrderByStatus(statuses)
              if (replaceOrder) {
                for (const item of items) {
                  nextOrder[getStatus(item)].push(item.id)
                }
              } else {
                // Preserve existing order
                for (const status of statuses) {
                  const prevIds = ws.orderByStatus[status] ?? []
                  for (const id of prevIds) {
                    const item = loadedById[id]
                    if (item && getStatus(item) === status) {
                      nextOrder[status].push(id)
                    }
                  }
                }
                // Append new items
                for (const item of items) {
                  const ids = nextOrder[getStatus(item)]
                  if (!ids.includes(item.id)) ids.push(item.id)
                }
              }

              ws.orderByStatus = nextOrder
            })
          },

          applyStatusLocal: (vaultId, itemId, newStatus) =>
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            set((state: any) => {
              const ws = state.projects[vaultId]
              if (!ws) return
              const item = ws.byId[itemId]
              if (!item) return
              if (getStatus(item) === newStatus) return

              // Remove from all columns
              for (const status of statuses) {
                const ids = ws.orderByStatus[status]
                const idx = ids.indexOf(itemId)
                if (idx >= 0) ids.splice(idx, 1)
              }

              setStatus(item, newStatus)
              ws.orderByStatus[newStatus].push(itemId)
            }),

          moveWithinStatus: (vaultId, status, activeId, overId) =>
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            set((state: any) => {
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
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            set((state: any) => {
              const ws = state.projects[vaultId]
              if (!ws) return
              const item = ws.byId[activeId]
              if (!item) return

              // Remove from all columns
              for (const status of statuses) {
                const ids = ws.orderByStatus[status]
                const idx = ids.indexOf(activeId)
                if (idx >= 0) ids.splice(idx, 1)
              }

              setStatus(item, targetStatus)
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
            }),

          setActiveId: (vaultId, id) =>
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            set((state: any) => {
              const ws = state.projects[vaultId]
              if (!ws) return
              ws.activeId = id
            }),

          setLastOverId: (vaultId, id) =>
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            set((state: any) => {
              const ws = state.projects[vaultId]
              if (!ws) return
              ws.lastOverId = id
            })
        }

        // Merge additional actions
        const extra = additionalActions
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          ? additionalActions(set as any, get as any, { statuses, getStatus })
          : {}

        return {
          ...baseState,
          ...extra
        } as FullState
      })
    )
  ) as UseBoundStore<StoreApi<FullState>>

  // Note: Store name assignment removed as Function.name is read-only in strict mode
  // Use devtools middleware if store naming is needed for debugging

  // Selector factories
  const selectItems = (
    vaultId: string | undefined
  ): ((state: FullState) => TEntity[]) => {
    if (!vaultId) return () => EMPTY_ITEMS

    let cached = itemsSelectorCache.get(vaultId)
    if (!cached) {
      cached = (state: FullState): TEntity[] => {
        const project = state.projects[vaultId]
        if (!project) return EMPTY_ITEMS

        const cacheEntry = itemsResultCache.get(vaultId)
        if (
          cacheEntry &&
          cacheEntry.byId === project.byId &&
          cacheEntry.orderByStatus === project.orderByStatus
        ) {
          return cacheEntry.result
        }

        const result = flattenItems(project.byId, project.orderByStatus, statuses)
        itemsResultCache.set(vaultId, {
          byId: project.byId,
          orderByStatus: project.orderByStatus,
          result
        })
        return result
      }
      itemsSelectorCache.set(vaultId, cached)
    }
    return cached
  }

  const selectLoading = (
    vaultId: string | undefined
  ): ((state: FullState) => boolean) => {
    if (!vaultId) return () => true

    let cached = loadingSelectorCache.get(vaultId)
    if (!cached) {
      cached = (state: FullState): boolean =>
        state.projects[vaultId]?.loading ?? true
      loadingSelectorCache.set(vaultId, cached)
    }
    return cached
  }

  const selectActiveId = (
    vaultId: string | undefined
  ): ((state: FullState) => string | null) => {
    if (!vaultId) return () => null

    let cached = activeIdSelectorCache.get(vaultId)
    if (!cached) {
      cached = (state: FullState): string | null =>
        state.projects[vaultId]?.activeId ?? null
      activeIdSelectorCache.set(vaultId, cached)
    }
    return cached
  }

  return {
    useStore,
    defaultProjectState,
    EMPTY_ITEMS,
    selectItems,
    selectLoading,
    selectActiveId
  }
}
