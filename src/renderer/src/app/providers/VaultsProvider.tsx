import { createContext, useCallback, useContext, useMemo, useEffect } from 'react'
import type { VaultInfo } from '@/types'
import { useQueryClient } from '@tanstack/react-query'
import {
  useVaultsQuery,
  useAddVaultMutation,
  useRemoveVaultMutation,
  pickRepoPath as pickPath
} from '@/features/vaults'
import { useVaultStore } from '@/app/state/vaultStore'

interface VaultsContextValue {
  vaults: VaultInfo[]
  loading: boolean
  refreshVaults: () => Promise<void>
  addVault: (input: { repoPath: string; name?: string }) => Promise<VaultInfo>
  removeVault: (id: string) => Promise<void>
  pickRepoPath: () => Promise<string | null>
}

const VaultsContext = createContext<VaultsContextValue | undefined>(undefined)

// All vault operations go through oRPC endpoints

export function VaultsProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient()

  // VaultStore actions
  const setVaultsInStore = useVaultStore((s) => s.setVaults)
  const addVaultToStore = useVaultStore((s) => s.addVault)
  const removeVaultFromStore = useVaultStore((s) => s.removeVault)

  const query = useVaultsQuery()
  const vaults = (query.data ?? []) as VaultInfo[]
  const loading = !!query.isLoading

  // Sync vaults to store when query updates
  useEffect(() => {
    if (!query.isLoading && query.data) {
      setVaultsInStore(query.data as VaultInfo[])
    }
  }, [query.isLoading, query.data, setVaultsInStore])

  const addMutation = useAddVaultMutation()
  const removeMutation = useRemoveVaultMutation()

  const refreshVaults = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['vaults', 'list'] })
  }, [queryClient])

  const addVault = useCallback(
    async (input: { repoPath: string; name?: string }) => {
      const vault = await addMutation.mutateAsync(input)
      addVaultToStore(vault)
      await queryClient.invalidateQueries({ queryKey: ['vaults', 'list'] })
      return vault
    },
    [addMutation, addVaultToStore, queryClient]
  )

  const removeVault = useCallback(
    async (id: string) => {
      await removeMutation.mutateAsync({ id })
      removeVaultFromStore(id)
      await queryClient.invalidateQueries({ queryKey: ['vaults', 'list'] })
    },
    [removeMutation, removeVaultFromStore, queryClient]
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
