import { useEffect, useMemo, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { orpc } from '@/lib/orpcQuery'
import { FS_BASE_KEYS } from '@shared/constants'
import { useDocsStore, type DocsWatcherState, type DocumentEntry } from '@renderer/store/docsStore'
import type { DocsWatcherEvent } from '@shared/types/webui'
import { FILE_TREE_DEPTH } from '@/features/docs/constants'

function toProjectKey(vaultId?: string): string {
  const trimmed = vaultId?.trim()
  if (!trimmed || trimmed.length === 0) {
    return '__default__'
  }
  return trimmed
}

function toDocKey(vaultId: string | undefined, path?: string | null): string | null {
  if (!path) return null
  return `${toProjectKey(vaultId)}::${path}`
}

/**
 * Subscribe to docs watcher events for a vault.
 * Handles subscription lifecycle and cleanup.
 */
export function useDocsWatcher(vaultId?: string): void {
  const handleEventRef = useRef(useDocsStore((state) => state.handleEvent))
  const clearProjectRef = useRef(useDocsStore((state) => state.clearProject))

  handleEventRef.current = useDocsStore((state) => state.handleEvent)
  clearProjectRef.current = useDocsStore((state) => state.clearProject)

  useEffect(() => {
    if (!vaultId) {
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

    const unsubscribe = docsApi.subscribe({ vaultId: vaultId }, (event) => {
      handleEventRef.current(event)
    })
    return () => {
      unsubscribe?.()
      clearProjectRef.current(vaultId)
    }
  }, [vaultId])
}

/**
 * Get live document content from the docs store.
 */
export function useDocContent(vaultId: string | undefined, path: string | undefined): DocumentEntry | undefined {
  const selector = useMemo(() => {
    const key = toDocKey(vaultId, path ?? null)
    return (state: DocsWatcherState) => (key ? state.files[key] : undefined)
  }, [vaultId, path])
  return useDocsStore(selector)
}

/**
 * Get the structureVersion for a project (used internally for auto-refresh).
 */
function useStructureVersion(vaultId?: string): number {
  const selector = useMemo(() => {
    const key = toProjectKey(vaultId)
    return (state: DocsWatcherState) => state.statuses[key]?.structureVersion ?? 0
  }, [vaultId])
  return useDocsStore(selector)
}

/**
 * Auto-invalidate fs.tree query when document structure changes.
 */
export function useDocsTreeAutoRefetch(vaultId?: string, depth: number = FILE_TREE_DEPTH): void {
  const qc = useQueryClient()
  const structureVersion = useStructureVersion(vaultId)
  const isFirstRender = useRef(true)

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false
      return
    }

    if (!vaultId) return

    const input = { base: FS_BASE_KEYS.RANTNOTE, depth }
    const treeQuery = orpc.fs.tree.queryOptions({ input })
    void qc.invalidateQueries({ queryKey: treeQuery.queryKey })
  }, [vaultId, depth, qc, structureVersion])
}
