/**
 * Shared hook for PARA tree queries
 *
 * Consolidates the common pattern of:
 * 1. Resolving vaultId (with optional override)
 * 2. Fetching file tree with useFsTreeQuery
 * 3. Parsing PARA structure from tree
 */

import { useFsTreeQuery } from '@/features/docs/api/docsHooks'
import { useActiveVaultIdOptional } from '@/hooks/useActiveVault'
import { getParaStructure } from '@/features/vault-dashboard/utils/paraScanner'
import { FS_BASE_KEYS } from '@shared/constants'
import type { FsTreeNode } from '@/types'

interface UseParaTreeQueryOptions {
  vaultIdOverride?: string
  depth?: number
}

interface UseParaTreeQueryResult {
  vaultId: string | undefined
  tree: FsTreeNode | null
  paraStructure: ReturnType<typeof getParaStructure> | null
  isLoading: boolean
  error: Error | null
  refetch: () => void
}

export function useParaTreeQuery(options: UseParaTreeQueryOptions = {}): UseParaTreeQueryResult {
  const { vaultIdOverride, depth = 3 } = options

  const activeVaultId = useActiveVaultIdOptional()
  const vaultId = vaultIdOverride ?? activeVaultId ?? undefined

  const treeQuery = useFsTreeQuery({
    base: FS_BASE_KEYS.VAULT_ROOT,
    depth,
    vaultId,
    enabled: !!vaultId
  })

  const tree = treeQuery.data as FsTreeNode | null
  const paraStructure = tree ? getParaStructure(tree) : null

  return {
    vaultId,
    tree,
    paraStructure,
    isLoading: treeQuery.isLoading,
    error: treeQuery.error ?? null,
    refetch: () => void treeQuery.refetch()
  }
}
