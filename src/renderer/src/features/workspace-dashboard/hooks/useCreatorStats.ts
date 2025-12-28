/**
 * Hook for fetching creator statistics from PARA directories
 */

import { useEffect, useState, useCallback } from 'react'
import { useFsTreeQuery } from '@/features/spec/api/hooks'
import { fetchFile } from '@/features/spec/api/fs'
import type { FsTreeNode } from '@/types'
import type { CreatorStats } from '../types/para'
import { getParaStructure, isThisWeek } from '@/features/workspace-dashboard/utils/paraScanner'
import { parseFrontmatter } from '@/features/workspace/utils/frontmatterParser'
import { collectMarkdownFiles, findNodeByPath } from '@/features/workspace/utils/fileTreeUtils'
import { FS_BASE_KEYS } from '@shared/constants'
import { useActiveVaultIdOptional } from '@/app/hooks/useActiveVault'

export function useCreatorStats(vaultIdOverride?: string) {
  const activeVaultId = useActiveVaultIdOptional()
  const vaultId = vaultIdOverride ?? activeVaultId

  const [stats, setStats] = useState<CreatorStats | null>(null)
  const [loading, setLoading] = useState(true)

  // Get the file tree from project root (base=FS_BASE_KEYS.PROJECT_ROOT means workspace root)
  const treeQuery = useFsTreeQuery({
    base: FS_BASE_KEYS.PROJECT_ROOT,
    depth: 3,
    vaultId,
    enabled: !!vaultId
  })

  const loadStats = useCallback(async () => {
    if (!vaultId || !treeQuery.data) {
      setStats(null)
      setLoading(false)
      return
    }

    setLoading(true)
    const tree = treeQuery.data as FsTreeNode
    const paraStructure = getParaStructure(tree)

    // Initialize counters
    let publishedThisWeek = 0
    let inProgress = 0
    let pendingMaterials = 0
    let topicPoolSize = 0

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
            base: FS_BASE_KEYS.PROJECT_ROOT,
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
    inProgress = await processDirectory(paraStructure.project, (content) => {
      const fm = parseFrontmatter(content)
      return fm.status === 'in-progress'
    })

    // Scan Resources for pending materials
    pendingMaterials = await processDirectory(paraStructure.resource, (content) => {
      const fm = parseFrontmatter(content)
      return fm.status === 'raw' || !fm.status
    })

    // Scan Archives for this week's published
    publishedThisWeek = await processDirectory(paraStructure.archive, (content) => {
      const fm = parseFrontmatter(content)
      return isThisWeek(fm.updated as string) || isThisWeek(fm.published_at as string)
    })

    // Scan Inbox for topic ideas
    topicPoolSize = await processDirectory(paraStructure.inbox, (content) => {
      const fm = parseFrontmatter(content)
      const tags = fm.tags as string[] | undefined
      const hasTopicIdeaTag = tags?.some((tag) => tag.toLowerCase().includes('topic-idea'))
      const hasTopicIdeaInContent = content.toLowerCase().includes('#topic-idea')
      return hasTopicIdeaTag || hasTopicIdeaInContent
    })

    setStats({
      publishedThisWeek,
      inProgress,
      pendingMaterials,
      topicPoolSize,
      lastUpdated: new Date().toISOString()
    })
    setLoading(false)
  }, [vaultId, treeQuery.data])

  useEffect(() => {
    void loadStats()
  }, [loadStats])

  return { data: stats, loading, refresh: loadStats }
}
