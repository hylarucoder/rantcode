/**
 * Shared hook for fetching PARA projects
 *
 * Uses TanStack Query for automatic caching and refetching.
 */

import { useQuery } from '@tanstack/react-query'
import { fetchFile } from '@/features/docs/api/fsApi'
import type { FsTreeNode } from '@/types'
import type { ActiveProject } from '@/features/vault-dashboard/types/para'
import { parseStatus, parsePriority } from '@/features/vault-dashboard/utils/paraScanner'
import { parseFrontmatter, titleFromFilename } from '@/features/workspace/utils/frontmatterParser'
import { findNodeByPath } from '@/features/workspace/utils/fileTreeUtils'
import { FS_BASE_KEYS } from '@shared/constants'
import { useParaTreeQuery } from './useParaTreeQuery'

const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 } as const
const INDEX_FILE_NAMES = ['index.md', 'readme.md']

interface UseProjectsOptions {
  /** Limit the number of results (undefined = no limit) */
  limit?: number
  /** Filter function for projects (undefined = include all) */
  filter?: (project: ActiveProject) => boolean
  /** Override the active vault ID */
  vaultIdOverride?: string
}

interface UseProjectsResult {
  data: ActiveProject[]
  loading: boolean
  refresh: () => void
}

async function fetchProjects(
  vaultId: string,
  tree: FsTreeNode,
  projectPath: string,
  filter?: (project: ActiveProject) => boolean,
  limit?: number
): Promise<ActiveProject[]> {
  const projectNode = findNodeByPath(tree, projectPath)
  if (!projectNode?.children) {
    return []
  }

  const projectFolders = projectNode.children.filter((child) => child?.dir)
  const allProjects: ActiveProject[] = []

  for (const folder of projectFolders) {
    if (!folder) continue

    const indexFile = folder.children?.find((child) =>
      INDEX_FILE_NAMES.includes(child?.name?.toLowerCase() ?? '')
    )

    const project = await parseProjectFromFolder(folder, indexFile, vaultId)
    if (!filter || filter(project)) {
      allProjects.push(project)
    }
  }

  // Sort by priority (high first) then by status
  allProjects.sort((a, b) => {
    if (a.priority !== b.priority) {
      return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]
    }
    return a.status.localeCompare(b.status)
  })

  return limit ? allProjects.slice(0, limit) : allProjects
}

async function parseProjectFromFolder(
  folder: FsTreeNode,
  indexFile: FsTreeNode | undefined,
  vaultId: string
): Promise<ActiveProject> {
  try {
    let fm: Record<string, unknown> = {}

    if (indexFile) {
      const { content } = await fetchFile({
        base: FS_BASE_KEYS.VAULT_ROOT,
        path: indexFile.path,
        vaultId
      })
      fm = parseFrontmatter(content)
    }

    const status = parseStatus(fm.status) as ActiveProject['status']
    const priority = parsePriority(fm.priority)

    return {
      id: folder.path,
      title: (fm.title as string) || titleFromFilename(folder.name || ''),
      status: status || 'in-progress',
      priority,
      progress: typeof fm.progress === 'number' ? fm.progress : 0,
      filePath: folder.path,
      updatedAt: fm.updated as string | undefined
    }
  } catch {
    // Fallback for folders without readable index files
    return {
      id: folder.path,
      title: titleFromFilename(folder.name || ''),
      status: 'in-progress',
      priority: 'medium',
      progress: 0,
      filePath: folder.path,
      updatedAt: undefined
    }
  }
}

export function useProjects(options: UseProjectsOptions = {}): UseProjectsResult {
  const { limit, filter, vaultIdOverride } = options

  const { vaultId, tree, paraStructure } = useParaTreeQuery({ vaultIdOverride })

  const projectPath = paraStructure?.project?.path

  const query = useQuery({
    queryKey: ['projects', vaultId, projectPath, limit],
    queryFn: () => fetchProjects(vaultId!, tree!, projectPath!, filter, limit),
    enabled: !!vaultId && !!tree && !!projectPath,
    staleTime: 30_000
  })

  return {
    data: query.data ?? [],
    loading: query.isLoading,
    refresh: query.refetch
  }
}
