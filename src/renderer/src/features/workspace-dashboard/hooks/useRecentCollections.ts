/**
 * Hook for fetching recent collections from PARA Resource directory
 */

import { useEffect, useState, useCallback } from 'react'
import { useFsTreeQuery } from '@/features/spec/api/hooks'
import { fetchFile } from '@/features/spec/api/fs'
import type { FsTreeNode } from '@/types'
import type { RecentCollection } from '../types/para'
import { getParaStructure } from '@/features/workspace-dashboard/utils/paraScanner'
import { parseFrontmatter, titleFromFilename } from '@/features/workspace/utils/frontmatterParser'
import { collectMarkdownFiles, findNodeByPath } from '@/features/workspace/utils/fileTreeUtils'
import { FS_BASE_KEYS } from '@shared/constants'
import { useVault } from '@/app/providers'

export function useRecentCollections(vaultIdOverride?: string, limit = 5) {
  const ctx = useVault()
  const vaultId = vaultIdOverride ?? ctx.vaultId

  const [collections, setCollections] = useState<RecentCollection[]>([])
  const [loading, setLoading] = useState(true)

  // Get the file tree from project root
  const treeQuery = useFsTreeQuery({
    base: FS_BASE_KEYS.PROJECT_ROOT,
    depth: 3,
    vaultId,
    enabled: !!vaultId
  })

  const loadCollections = useCallback(async () => {
    if (!vaultId || !treeQuery.data) {
      setCollections([])
      setLoading(false)
      return
    }

    setLoading(true)
    const tree = treeQuery.data as FsTreeNode
    const paraStructure = getParaStructure(tree)
    const recentCollections: RecentCollection[] = []

    if (!paraStructure.resource) {
      setCollections([])
      setLoading(false)
      return
    }

    const resourceNode = findNodeByPath(tree, paraStructure.resource.path)
    if (!resourceNode) {
      setCollections([])
      setLoading(false)
      return
    }

    const files = collectMarkdownFiles(resourceNode)

    for (const file of files) {
      try {
        const { content } = await fetchFile({
          base: FS_BASE_KEYS.PROJECT_ROOT,
          path: file.path,
          vaultId
        })

        const fm = parseFrontmatter(content)

        recentCollections.push({
          path: file.path,
          title: fm.title || titleFromFilename(file.name),
          source: (fm.source as RecentCollection['source']) || 'other',
          capturedAt: (fm.captured_at as string) || new Date().toISOString(),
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

    setCollections(recentCollections.slice(0, limit))
    setLoading(false)
  }, [vaultId, treeQuery.data, limit])

  useEffect(() => {
    void loadCollections()
  }, [loadCollections])

  return { data: collections, loading, refresh: loadCollections }
}
