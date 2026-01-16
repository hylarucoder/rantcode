/**
 * Hook for fetching active projects from PARA Project directory
 * Returns only non-completed projects, limited to top 5.
 */

import { useProjects } from './useProjects'
import type { ActiveProject } from '@/features/vault-dashboard/types/para'

const ACTIVE_PROJECT_LIMIT = 5

function isActiveProject(project: ActiveProject): boolean {
  return project.status !== 'done'
}

export function useActiveProjects(vaultIdOverride?: string): ReturnType<typeof useProjects> {
  return useProjects({
    limit: ACTIVE_PROJECT_LIMIT,
    filter: isActiveProject,
    vaultIdOverride
  })
}
