/**
 * Hook for fetching creator statistics from PARA directories
 *
 * Uses TanStack Query for automatic caching and refetching.
 */

import { useQuery } from '@tanstack/react-query'

import { FS_BASE_KEYS } from '@shared/constants'

import { fetchFile } from '@/features/docs/api/fsApi'
import { isThisWeek, getParaStructure } from '@/features/vault-dashboard/utils/paraScanner'
import { collectMarkdownFiles, findNodeByPath } from '@/features/workspace/utils/fileTreeUtils'
import { parseFrontmatter } from '@/features/workspace/utils/frontmatterParser'
import type { FsTreeNode } from '@/types'

import type { CreatorStats } from '@/features/vault-dashboard/types/para'
import { useParaTreeQuery } from './useParaTreeQuery'

async function fetchCreatorStats(
  vaultId: string,
  tree: FsTreeNode,
  paraStructure: ReturnType<typeof getParaStructure>
): Promise<CreatorStats> {
  // Helper to process a directory with a specific check
  const processDirectory = async (
    dirInfo: { path: string } | null,
    checkFn: (content: string) => boolean
  ) => {
    if (!dirInfo) return 0

    const dirNode = findNodeByPath(tree, dirInfo.path)
    if (!dirNode) return 0

    const files = collectMarkdownFiles(dirNode)
    let count = 0

    for (const file of files) {
      try {
        const { content } = await fetchFile({
          base: FS_BASE_KEYS.VAULT_ROOT,
          path: file.path,
          vaultId
        })
        if (checkFn(content)) {
          count++
        }
      } catch {
        // Skip files that can't be read
      }
    }

    return count
  }

  // Scan Projects for in-progress
  const inProgress = await processDirectory(paraStructure.project, (content) => {
    const fm = parseFrontmatter(content)
    return fm.status === 'in-progress'
  })

  // Scan Resources for pending materials
  const pendingMaterials = await processDirectory(paraStructure.resource, (content) => {
    const fm = parseFrontmatter(content)
    return fm.status === 'raw' || !fm.status
  })

  // Scan Archives for this week's published
  const publishedThisWeek = await processDirectory(paraStructure.archive, (content) => {
    const fm = parseFrontmatter(content)
    return isThisWeek(fm.updated as string) || isThisWeek(fm.published_at as string)
  })

  // Scan Inbox for topic ideas
  const topicPoolSize = await processDirectory(paraStructure.inbox, (content) => {
    const fm = parseFrontmatter(content)
    const tags = Array.isArray(fm.tags) ? (fm.tags as string[]) : []
    const hasTopicIdeaTag = tags.some((tag) => tag.toLowerCase().includes('topic-idea'))
    const hasTopicIdeaInContent = content.toLowerCase().includes('#topic-idea')
    return hasTopicIdeaTag || hasTopicIdeaInContent
  })

  return {
    publishedThisWeek,
    inProgress,
    pendingMaterials,
    topicPoolSize,
    lastUpdated: new Date().toISOString()
  }
}

export function useCreatorStats(vaultIdOverride?: string) {
  const { vaultId, tree, paraStructure } = useParaTreeQuery({ vaultIdOverride })

  const query = useQuery({
    queryKey: ['creatorStats', vaultId],
    queryFn: () => fetchCreatorStats(vaultId!, tree!, paraStructure!),
    enabled: !!vaultId && !!tree && !!paraStructure,
    staleTime: 30_000
  })

  return {
    data: query.data ?? null,
    loading: query.isLoading,
    refresh: query.refetch
  }
}
