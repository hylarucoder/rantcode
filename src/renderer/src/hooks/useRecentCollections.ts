/**
 * Hook for fetching recent collections from PARA Resource directory
 *
 * Uses TanStack Query for automatic caching and refetching.
 */

import { useQuery } from '@tanstack/react-query'
import { fetchFile } from '@/features/docs/api/fsApi'
import type { FsTreeNode } from '@/types'
import type { RecentCollection } from '@/features/vault-dashboard/types/para'
import { parseFrontmatter, titleFromFilename } from '@/features/workspace/utils/frontmatterParser'
import { collectMarkdownFiles, findNodeByPath } from '@/features/workspace/utils/fileTreeUtils'
import { FS_BASE_KEYS } from '@shared/constants'
import { useParaTreeQuery } from './useParaTreeQuery'

async function fetchRecentCollections(
  vaultId: string,
  tree: FsTreeNode,
  resourcePath: string,
  limit: number
): Promise<RecentCollection[]> {
  const resourceNode = findNodeByPath(tree, resourcePath)
  if (!resourceNode) {
    return []
  }

  const files = collectMarkdownFiles(resourceNode)
  const recentCollections: RecentCollection[] = []

  for (const file of files) {
    try {
      const { content } = await fetchFile({
        base: FS_BASE_KEYS.VAULT_ROOT,
        path: file.path,
        vaultId
      })

      const fm = parseFrontmatter(content)

      recentCollections.push({
        path: file.path,
        title: String(fm.title || '') || titleFromFilename(file.name),
        source: (fm.source as RecentCollection['source']) || 'other',
        capturedAt: String(fm.captured_at || '') || new Date().toISOString(),
        type: (fm.type as RecentCollection['type']) || 'note'
      })
    } catch {
      // Skip files that can't be read
    }
  }

  // Sort by captured_at descending (most recent first)
  recentCollections.sort((a, b) => {
    const dateA = new Date(a.capturedAt).getTime()
    const dateB = new Date(b.capturedAt).getTime()
    return dateB - dateA
  })

  return recentCollections.slice(0, limit)
}

export function useRecentCollections(vaultIdOverride?: string, limit = 5) {
  const { vaultId, tree, paraStructure } = useParaTreeQuery({ vaultIdOverride })

  const resourcePath = paraStructure?.resource?.path

  const query = useQuery({
    queryKey: ['recentCollections', vaultId, resourcePath, limit],
    queryFn: () => fetchRecentCollections(vaultId!, tree!, resourcePath!, limit),
    enabled: !!vaultId && !!tree && !!resourcePath,
    staleTime: 30_000
  })

  return {
    data: query.data ?? [],
    loading: query.isLoading,
    refresh: query.refetch
  }
}
