/**
 * Hook for fetching all PARA projects (not limited)
 */

import { useProjects } from './useProjects'

export function useAllProjects(vaultIdOverride?: string) {
  return useProjects({ vaultIdOverride })
}
