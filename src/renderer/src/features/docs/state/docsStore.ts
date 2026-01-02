import { useEffect, useMemo, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { orpc } from '@/lib/orpcQuery'
import { FS_BASE_KEYS } from '@shared/constants'
import { create } from 'zustand'
import type { DocsWatcherEvent } from '@shared/types/webui'
import { FILE_TREE_DEPTH } from '../constants'

const DEFAULT_PROJECT_KEY = '__default__'

function normalizeProjectId(projectId?: string): string | undefined {
  const trimmed = projectId?.trim()
  if (!trimmed || trimmed.length === 0) {
    return undefined
  }
  return trimmed
}

function toProjectKey(projectId?: string): string {
  return normalizeProjectId(projectId) ?? DEFAULT_PROJECT_KEY
}

function toDocKey(projectId: string | undefined, path?: string | null): string | null {
  if (!path) return null
  return `${toProjectKey(projectId)}::${path}`
}

interface DocumentEntry {
  projectId?: string
  path: string
  content?: string
  updatedAt?: number
}

interface ProjectStatus {
  ready: boolean
  error?: string
  /** Increments on structure changes (ready/add/unlink), used to trigger tree refresh */
  structureVersion: number
}

interface DocsWatcherState {
  files: Record<string, DocumentEntry>
  statuses: Record<string, ProjectStatus>
  handleEvent: (event: DocsWatcherEvent) => void
  setInitialContent: (projectId: string | undefined, path: string, content?: string) => void
  clearProject: (projectId: string | undefined) => void
}

export const useDocsStore = create<DocsWatcherState>((set) => ({
  files: {},
  statuses: {},
  handleEvent: (event) =>
    set((state) => {
      const projectKey = toProjectKey(event.projectId)
      if (event.kind === 'ready') {
        const prev = state.statuses[projectKey]
        return {
          ...state,
          statuses: {
            ...state.statuses,
            [projectKey]: { ready: true, structureVersion: (prev?.structureVersion ?? 0) + 1 }
          }
        }
      }

      if (event.kind === 'error') {
        const prev = state.statuses[projectKey]
        return {
          ...state,
          statuses: {
            ...state.statuses,
            [projectKey]: { ready: false, error: event.message, structureVersion: prev?.structureVersion ?? 0 }
          }
        }
      }

      const docKey = toDocKey(event.projectId, event.path)
      if (!docKey) {
        return state
      }

      if (event.changeType === 'unlink') {
        if (!state.files[docKey]) {
          return state
        }
        const nextFiles = { ...state.files }
        delete nextFiles[docKey]
        const prev = state.statuses[projectKey]
        return {
          ...state,
          files: nextFiles,
          statuses: {
            ...state.statuses,
            [projectKey]: { ready: true, structureVersion: (prev?.structureVersion ?? 0) + 1 }
          }
        }
      }

      const prevEntry = state.files[docKey]
      const nextContent = typeof event.content === 'string' ? event.content : prevEntry?.content
      const nextUpdatedAt = event.updatedAt ?? prevEntry?.updatedAt
      if (prevEntry && prevEntry.content === nextContent && prevEntry.updatedAt === nextUpdatedAt) {
        return state
      }

      const prev = state.statuses[projectKey]
      // Only increment structureVersion on 'add', not on 'change'
      const nextVersion =
        event.changeType === 'add'
          ? (prev?.structureVersion ?? 0) + 1
          : (prev?.structureVersion ?? 0)

      return {
        ...state,
        files: {
          ...state.files,
          [docKey]: {
            projectId: event.projectId,
            path: event.path,
            content: nextContent,
            updatedAt: nextUpdatedAt
          }
        },
        statuses: {
          ...state.statuses,
          [projectKey]: { ready: true, structureVersion: nextVersion }
        }
      }
    }),
  setInitialContent: (projectId, path, content) =>
    set((state) => {
      if (typeof content !== 'string') {
        return state
      }
      const docKey = toDocKey(projectId, path)
      if (!docKey) {
        return state
      }
      const projectKey = toProjectKey(projectId)
      const prev = state.statuses[projectKey]
      return {
        ...state,
        files: {
          ...state.files,
          [docKey]: {
            projectId,
            path,
            content,
            updatedAt: Date.now()
          }
        },
        statuses: {
          ...state.statuses,
          [projectKey]: { ready: true, structureVersion: prev?.structureVersion ?? 0 }
        }
      }
    }),
  clearProject: (projectId) =>
    set((state) => {
      const projectKey = toProjectKey(projectId)
      const hasFiles = Object.keys(state.files).some((key) => key.startsWith(`${projectKey}::`))
      if (!hasFiles && !state.statuses[projectKey]) {
        return state
      }
      const nextFiles: Record<string, DocumentEntry> = {}
      for (const [key, value] of Object.entries(state.files)) {
        if (!key.startsWith(`${projectKey}::`)) {
          nextFiles[key] = value
        }
      }
      const nextStatuses = { ...state.statuses }
      delete nextStatuses[projectKey]
      return {
        ...state,
        files: nextFiles,
        statuses: nextStatuses
      }
    })
}))

export function useDocsWatcher(projectId?: string): void {
  // Use refs to avoid unnecessary re-renders when these functions change
  const handleEventRef = useRef(useDocsStore((state) => state.handleEvent))
  const clearProjectRef = useRef(useDocsStore((state) => state.clearProject))

  // Update refs only when the functions actually change (Zustand guarantees stability)
  handleEventRef.current = useDocsStore((state) => state.handleEvent)
  clearProjectRef.current = useDocsStore((state) => state.clearProject)

  useEffect(() => {
    if (!projectId) {
      return undefined
    }

    type DocsSubscribe = (
      opts: { vaultId?: string },
      handler: (event: DocsWatcherEvent) => void
    ) => () => void
    const docsApi = (
      window as unknown as {
        api?: { docs?: { subscribe?: DocsSubscribe } }
      }
    ).api?.docs
    if (!docsApi?.subscribe) {
      return undefined
    }

    const unsubscribe = docsApi.subscribe({ vaultId: projectId }, (event) => {
      handleEventRef.current(event)
    })
    return () => {
      unsubscribe?.()
      clearProjectRef.current(projectId)
    }
  }, [projectId]) // Only depend on projectId, not the functions
}

export function useDocContent(projectId: string | undefined, path: string | undefined) {
  const selector = useMemo(() => {
    const key = toDocKey(projectId, path ?? null)
    return (state: DocsWatcherState) => (key ? state.files[key] : undefined)
  }, [projectId, path])
  return useDocsStore(selector)
}

/**
 * Get the structureVersion for a project (used internally for auto-refresh).
 * structureVersion increments on ready/add/unlink events.
 */
function useStructureVersion(projectId?: string): number {
  const selector = useMemo(() => {
    const key = toProjectKey(projectId)
    return (state: DocsWatcherState) => state.statuses[key]?.structureVersion ?? 0
  }, [projectId])
  return useDocsStore(selector)
}

/**
 * 当 rantflow 目录结构发生变更（新增/删除/ready）时，自动触发 fs.tree 的失效。
 * 依赖 useDocsWatcher 订阅的事件更新 store 的 structureVersion。
 */
export function useDocsTreeAutoRefetch(projectId?: string, depth: number = FILE_TREE_DEPTH): void {
  const qc = useQueryClient()
  const structureVersion = useStructureVersion(projectId)
  const isFirstRender = useRef(true)

  useEffect(() => {
    // Skip invalidation on first render (initial mount)
    if (isFirstRender.current) {
      isFirstRender.current = false
      return
    }

    if (!projectId) return

    const input = { base: FS_BASE_KEYS.RANTNOTE, depth }
    const treeQuery = orpc.fs.tree.queryOptions({ input })
    void qc.invalidateQueries({ queryKey: treeQuery.queryKey })
  }, [projectId, depth, qc, structureVersion])
}
