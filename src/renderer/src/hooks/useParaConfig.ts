/**
 * Hook for fetching PARA configuration
 *
 * Provides access to the PARA directory paths configured for the active vault.
 */

import { useQuery } from '@tanstack/react-query'
import { orpc } from '@/lib/orpcQuery'
import { useActiveVaultId } from './useActiveVault'
import type { ParaConfig } from '@shared/orpc/schemas'

export interface UseParaConfigResult {
  /** PARA configuration */
  config: ParaConfig | null
  /** Loading state */
  isLoading: boolean
  /** Error state */
  error: Error | null
  /** Refetch function */
  refetch: () => void
}

/**
 * Get PARA directory configuration for the active vault
 *
 * @example
 * ```tsx
 * const { config, isLoading } = useParaConfig()
 * if (config) {
 *   console.log(config.area) // "002-Area"
 *   console.log(config.resource) // "003-Resource"
 * }
 * ```
 */
export function useParaConfig(): UseParaConfigResult {
  const vaultId = useActiveVaultId()

  const query = useQuery({
    queryKey: ['para', 'config', vaultId],
    queryFn: () => orpc.para.getConfig.call({}),
    enabled: !!vaultId,
    staleTime: 5 * 60 * 1000 // 5 minutes - PARA config rarely changes
  })

  return {
    config: query.data ?? null,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch
  }
}
