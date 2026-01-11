/**
 * Hook for fetching all PARA projects (not limited)
 */

import { useProjects } from '@/features/vault-dashboard/hooks/useProjects'

export function useAllProjects(vaultIdOverride?: string) {
  return useProjects({ vaultIdOverride })
}
