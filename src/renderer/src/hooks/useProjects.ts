/**
 * Shared hook for fetching PARA projects
 *
 * Uses TanStack Query for automatic caching and refetching.
 * Reads project metadata from project.md (preferred) or index.md/readme.md (fallback).
 */

import { useQuery } from '@tanstack/react-query'
import { fetchFile } from '@/features/docs/api/fsApi'
import type { FsTreeNode } from '@/types'
import type { ActiveProject } from '@/features/vault-dashboard/types/para'
import { parseStatus } from '@/features/vault-dashboard/utils/paraScanner'
import { parseFrontmatter, titleFromFilename } from '@/features/workspace/utils/frontmatterParser'
import { findNodeByPath } from '@/features/workspace/utils/fileTreeUtils'
import { FS_BASE_KEYS } from '@shared/constants'
import { useParaTreeQuery } from './useParaTreeQuery'
import { PROJECT_META_FILE, safeParseProjectFrontmatter } from '@shared/schemas/project'

const PRIORITY_ORDER = { P0: 0, P1: 1, P2: 2 } as const
/** Fallback index files if project.md doesn't exist */
const LEGACY_INDEX_FILES = ['index.md', 'readme.md']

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

    // Priority: project.md > index.md > readme.md
    const projectMetaFile = folder.children?.find(
      (child) => child?.name?.toLowerCase() === PROJECT_META_FILE
    )
    const legacyIndexFile = folder.children?.find((child) =>
      LEGACY_INDEX_FILES.includes(child?.name?.toLowerCase() ?? '')
    )
    const metaFile = projectMetaFile || legacyIndexFile

    const project = await parseProjectFromFolder(folder, metaFile, vaultId)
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
  metaFile: FsTreeNode | undefined,
  vaultId: string
): Promise<ActiveProject> {
  try {
    let fm: Record<string, unknown> = {}

    if (metaFile) {
      const { content } = await fetchFile({
        base: FS_BASE_KEYS.VAULT_ROOT,
        path: metaFile.path,
        vaultId
      })
      fm = parseFrontmatter(content)
    }

    // Try to parse with new schema first, fall back to legacy parsing
    const projectFm = safeParseProjectFrontmatter(fm)

    // Map new schema fields to ActiveProject
    // New schema uses: status (active/paused/completed/archived), priority (P0/P1/P2)
    // ActiveProject uses: status (planning/in-progress/review/done), priority (high/medium/low)
    const mapStatus = (s?: string): ActiveProject['status'] => {
      if (!s) return 'in-progress'
      const statusMap: Record<string, ActiveProject['status']> = {
        active: 'in-progress',
        paused: 'planning',
        completed: 'done',
        archived: 'done',
        // Legacy status values
        planning: 'planning',
        'in-progress': 'in-progress',
        review: 'review',
        done: 'done'
      }
      return statusMap[s] ?? 'in-progress'
    }

    const mapPriority = (p?: string): ActiveProject['priority'] => {
      if (p === 'P0' || p === 'P1' || p === 'P2') return p
      return 'P1'
    }

    const status = projectFm
      ? mapStatus(projectFm.status)
      : (parseStatus(fm.status) as ActiveProject['status']) || 'in-progress'

    const priority = projectFm
      ? mapPriority(projectFm.priority)
      : mapPriority(fm.priority as string | undefined)

    const title = projectFm?.name || (fm.title as string) || titleFromFilename(folder.name || '')

    return {
      id: folder.path,
      title,
      status,
      priority,
      progress: typeof fm.progress === 'number' ? fm.progress : 0,
      filePath: folder.path,
      updatedAt: fm.updated as string | undefined
    }
  } catch {
    // Fallback for folders without readable meta files
    return {
      id: folder.path,
      title: titleFromFilename(folder.name || ''),
      status: 'in-progress',
      priority: 'P1',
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
    refresh: () => void query.refetch()
  }
}
