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
  /** 初始内容（用于比较是否有未保存更改） */
  initialContent?: string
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
  /** 标记为 dirty 的文件路径集合 (key: vaultId::path) */
  dirtyFiles: Set<string>
  handleEvent: (event: DocsWatcherEvent) => void
  setInitialContent: (vaultId: string | undefined, path: string, content?: string) => void
  /** 标记文件为 dirty */
  markDirty: (vaultId: string | undefined, path: string) => void
  /** 清除文件的 dirty 状态 */
  clearDirty: (vaultId: string | undefined, path: string) => void
  /** 检查文件是否 dirty */
  isDirty: (vaultId: string | undefined, path: string) => boolean
  /** 获取指定 vault 中所有 dirty 文件的路径 */
  getDirtyPaths: (vaultId: string | undefined) => Set<string>
  clearProject: (vaultId: string | undefined) => void
}

export const useDocsStore = create<DocsWatcherState>((set, get) => ({
  files: {},
  statuses: {},
  dirtyFiles: new Set<string>(),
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
            [projectKey]: {
              ready: false,
              error: event.message,
              structureVersion: prev?.structureVersion ?? 0
            }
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
  markDirty: (vaultId, path) =>
    set((state) => {
      const docKey = toDocKey(vaultId, path)
      if (!docKey) return state
      if (state.dirtyFiles.has(docKey)) return state
      const nextDirty = new Set(state.dirtyFiles)
      nextDirty.add(docKey)
      return { ...state, dirtyFiles: nextDirty }
    }),
  clearDirty: (vaultId, path) =>
    set((state) => {
      const docKey = toDocKey(vaultId, path)
      if (!docKey) return state
      if (!state.dirtyFiles.has(docKey)) return state
      const nextDirty = new Set(state.dirtyFiles)
      nextDirty.delete(docKey)
      return { ...state, dirtyFiles: nextDirty }
    }),
  isDirty: (vaultId, path) => {
    const docKey = toDocKey(vaultId, path)
    if (!docKey) return false
    return get().dirtyFiles.has(docKey)
  },
  getDirtyPaths: (vaultId) => {
    const projectKey = toProjectKey(vaultId)
    const prefix = `${projectKey}::`
    const result = new Set<string>()
    for (const key of get().dirtyFiles) {
      if (key.startsWith(prefix)) {
        result.add(key.slice(prefix.length))
      }
    }
    return result
  },
  clearProject: (vaultId) =>
    set((state) => {
      const projectKey = toProjectKey(vaultId)
      const prefix = `${projectKey}::`
      const hasFiles = Object.keys(state.files).some((key) => key.startsWith(prefix))
      const hasDirty = [...state.dirtyFiles].some((key) => key.startsWith(prefix))
      if (!hasFiles && !state.statuses[projectKey] && !hasDirty) {
        return state
      }
      const nextFiles: Record<string, DocumentEntry> = {}
      for (const [key, value] of Object.entries(state.files)) {
        if (!key.startsWith(prefix)) {
          nextFiles[key] = value
        }
      }
      const nextDirty = new Set<string>()
      for (const key of state.dirtyFiles) {
        if (!key.startsWith(prefix)) {
          nextDirty.add(key)
        }
      }
      const nextStatuses = { ...state.statuses }
      delete nextStatuses[projectKey]
      return {
        ...state,
        files: nextFiles,
        dirtyFiles: nextDirty,
        statuses: nextStatuses
      }
    })
}))
