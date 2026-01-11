import { useMemo } from 'react'
import { useFsTreeQuery } from '@/features/docs/api/hooks'
import { useActiveVaultId } from '@/app/hooks/useActiveVault'
import { FS_BASE_KEYS } from '@shared/constants'

/** Maximum depth for file tree traversal */
export const FS_TREE_DEPTH = 8

/** Maximum number of suggestions in dropdown menus */
export const MAX_SUGGESTIONS = 20

/** Tree node structure from useFsTreeQuery */
interface TreeNode {
  dir: boolean
  path: string
  children?: TreeNode[]
}

/**
 * Hook to get flat list of file paths from the vault.
 *
 * Encapsulates tree walking logic previously in Composer.tsx
 */
export function useFilePaths(): string[] {
  const vaultId = useActiveVaultId()
  const docsTree = useFsTreeQuery({
    base: FS_BASE_KEYS.RANTNOTE,
    depth: FS_TREE_DEPTH,
    vaultId,
    enabled: !!vaultId
  })

  return useMemo(() => {
    const out: string[] = []

    const walk = (node: TreeNode | undefined): void => {
      if (!node) return
      if (node.dir) {
        node.children?.forEach(walk)
      } else if (node.path) {
        const prefix = `${FS_BASE_KEYS.RANTNOTE}/`
        out.push(node.path.startsWith(prefix) ? node.path.slice(prefix.length) : node.path)
      }
    }

    // Note: docsTree.data matches TreeNode structure from API
    walk(docsTree.data as TreeNode | undefined)
    return out
  }, [docsTree.data])
}
