import { createContext, useCallback, useContext, useMemo } from 'react'
import type { VaultInfo } from '@/types'
import { useQueryClient } from '@tanstack/react-query'
import {
  useVaultsQuery,
  useAddVaultMutation,
  useRemoveVaultMutation,
  pickRepoPath as pickPath
} from '@/features/vaults'

interface VaultsContextValue {
  vaults: VaultInfo[]
  loading: boolean
  refreshVaults: () => Promise<void>
  addVault: (input: { repoPath: string; name?: string }) => Promise<VaultInfo>
  removeVault: (id: string) => Promise<void>
  pickRepoPath: () => Promise<string | null>
}

const VaultsContext = createContext<VaultsContextValue | undefined>(undefined)

/**
 * VaultsProvider
 *
 * Provides vault operations using TanStack Query as the source of truth.
 * No longer syncs to Zustand - Query is the single source of truth for vault list.
 */
export function VaultsProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient()

  const query = useVaultsQuery()
  const vaults = useMemo(() => (query.data ?? []) as VaultInfo[], [query.data])
  const loading = !!query.isLoading

  const addMutation = useAddVaultMutation()
  const removeMutation = useRemoveVaultMutation()

  const refreshVaults = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['vaults', 'list'] })
  }, [queryClient])

  const addVault = useCallback(
    async (input: { repoPath: string; name?: string }) => {
      const vault = await addMutation.mutateAsync(input)
      await queryClient.invalidateQueries({ queryKey: ['vaults', 'list'] })
      return vault
    },
    [addMutation, queryClient]
  )

  const removeVault = useCallback(
    async (id: string) => {
      await removeMutation.mutateAsync({ id })
      await queryClient.invalidateQueries({ queryKey: ['vaults', 'list'] })
    },
    [removeMutation, queryClient]
  )

  const pickRepoPath = useCallback(async () => pickPath(), [])

  const value = useMemo<VaultsContextValue>(
    () => ({
      vaults,
      loading,
      refreshVaults,
      addVault,
      removeVault,
      pickRepoPath
    }),
    [vaults, loading, refreshVaults, addVault, removeVault, pickRepoPath]
  )

  return <VaultsContext.Provider value={value}>{children}</VaultsContext.Provider>
}

export function useVaults(): VaultsContextValue {
  const ctx = useContext(VaultsContext)
  if (!ctx) {
    throw new Error('useVaults must be used within VaultsProvider')
  }
  return ctx
}
