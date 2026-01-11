import { create } from 'zustand'
import type { DocsWatcherEvent } from '@shared/types/webui'

const DEFAULT_PROJECT_KEY = '__default__'

function normalizeProjectId(vaultId?: string): string | undefined {
  const trimmed = vaultId?.trim()
  if (!trimmed || trimmed.length === 0) {
    return undefined
  }
  return trimmed
}

function toProjectKey(vaultId?: string): string {
  return normalizeProjectId(vaultId) ?? DEFAULT_PROJECT_KEY
}

function toDocKey(vaultId: string | undefined, path?: string | null): string | null {
  if (!path) return null
  return `${toProjectKey(vaultId)}::${path}`
}

export interface DocumentEntry {
  vaultId?: string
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

export interface DocsWatcherState {
  files: Record<string, DocumentEntry>
  statuses: Record<string, ProjectStatus>
  handleEvent: (event: DocsWatcherEvent) => void
  setInitialContent: (vaultId: string | undefined, path: string, content?: string) => void
  clearProject: (vaultId: string | undefined) => void
}

export const useDocsStore = create<DocsWatcherState>((set) => ({
  files: {},
  statuses: {},
  handleEvent: (event) =>
    set((state) => {
      const projectKey = toProjectKey(event.vaultId)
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

      const docKey = toDocKey(event.vaultId, event.path)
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
            vaultId: event.vaultId,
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
  setInitialContent: (vaultId, path, content) =>
    set((state) => {
      if (typeof content !== 'string') {
        return state
      }
      const docKey = toDocKey(vaultId, path)
      if (!docKey) {
        return state
      }
      const projectKey = toProjectKey(vaultId)
      const prev = state.statuses[projectKey]
      return {
        ...state,
        files: {
          ...state.files,
          [docKey]: {
            vaultId,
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
  clearProject: (vaultId) =>
    set((state) => {
      const projectKey = toProjectKey(vaultId)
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

