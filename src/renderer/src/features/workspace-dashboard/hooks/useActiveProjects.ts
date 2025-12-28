/**
 * Hook for fetching active projects from PARA Project directory
 */

import { useEffect, useState, useCallback } from 'react'
import { useFsTreeQuery } from '@/features/spec/api/hooks'
import { fetchFile } from '@/features/spec/api/fs'
import type { FsTreeNode } from '@/types'
import type { ActiveProject } from '../types/para'
import {
  getParaStructure,
  parseStatus,
  parsePriority
} from '@/features/workspace-dashboard/utils/paraScanner'
import { parseFrontmatter, titleFromFilename } from '@/features/workspace/utils/frontmatterParser'
import { findNodeByPath } from '@/features/workspace/utils/fileTreeUtils'
import { FS_BASE_KEYS } from '@shared/constants'
import { useActiveVaultIdOptional } from '@/app/hooks/useActiveVault'

export function useActiveProjects(vaultIdOverride?: string) {
  const activeVaultId = useActiveVaultIdOptional()
  const vaultId = vaultIdOverride ?? activeVaultId

  const [projects, setProjects] = useState<ActiveProject[]>([])
  const [loading, setLoading] = useState(true)

  // Get the file tree from project root
  const treeQuery = useFsTreeQuery({
    base: FS_BASE_KEYS.PROJECT_ROOT,
    depth: 3,
    vaultId,
    enabled: !!vaultId
  })

  // Handle errors (e.g., project directory not found)
  if (treeQuery.error) {
    console.error('Failed to load file tree for active projects:', treeQuery.error)
  }

  const loadProjects = useCallback(async () => {
    // Handle error case or missing data
    if (!vaultId || treeQuery.error || !treeQuery.data) {
      setProjects([])
      setLoading(false)
      return
    }

    setLoading(true)
    const tree = treeQuery.data as FsTreeNode
    const paraStructure = getParaStructure(tree)
    const activeProjects: ActiveProject[] = []

    if (!paraStructure.project) {
      setProjects([])
      setLoading(false)
      return
    }

    const projectNode = findNodeByPath(tree, paraStructure.project.path)
    if (!projectNode || !projectNode.children) {
      setProjects([])
      setLoading(false)
      return
    }

    // Each subdirectory in Project folder represents a project
    const projectFolders = projectNode.children.filter((child) => child?.dir)

    for (const folder of projectFolders) {
      if (!folder) continue

      // Look for index.md or README.md in the project folder to get metadata
      const indexFile = folder.children?.find(
        (child) =>
          child?.name?.toLowerCase() === 'index.md' || child?.name?.toLowerCase() === 'readme.md'
      )

      try {
        let fm: Record<string, unknown> = {}

        if (indexFile) {
          const { content } = await fetchFile({
            base: FS_BASE_KEYS.PROJECT_ROOT,
            path: indexFile.path,
            vaultId
          })
          fm = parseFrontmatter(content)
        }

        const status = parseStatus(fm.status) as ActiveProject['status']
        const priority = parsePriority(fm.priority)

        // Only include active or in-progress projects (or projects without status)
        if (!status || (status !== 'done' && status !== 'canceled')) {
          activeProjects.push({
            id: folder.path,
            title: (fm.title as string) || titleFromFilename(folder.name || ''),
            status: status || 'in-progress',
            priority,
            progress: typeof fm.progress === 'number' ? fm.progress : 0,
            filePath: folder.path,
            updatedAt: fm.updated as string | undefined
          })
        }
      } catch {
        // If no index file or can't read, still show the folder as a project
        activeProjects.push({
          id: folder.path,
          title: titleFromFilename(folder.name || ''),
          status: 'in-progress',
          priority: 'medium',
          progress: 0,
          filePath: folder.path,
          updatedAt: undefined
        })
      }
    }

    // Sort by priority (high first) and then by status
    const priorityOrder = { high: 0, medium: 1, low: 2 }
    activeProjects.sort((a, b) => {
      if (a.priority !== b.priority) {
        return priorityOrder[a.priority] - priorityOrder[b.priority]
      }
      return a.status.localeCompare(b.status)
    })

    setProjects(activeProjects.slice(0, 5)) // Limit to top 5
    setLoading(false)
  }, [vaultId, treeQuery.data, treeQuery.error])

  useEffect(() => {
    void loadProjects()
  }, [loadProjects])

  return { data: projects, loading, refresh: loadProjects }
}
