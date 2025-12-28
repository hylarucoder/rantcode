/**
 * Vault Store
 *
 * Unified Zustand store for managing vault state.
 * This consolidates the VaultProvider context into Zustand for consistent state management.
 */

import { create } from 'zustand'
import { persist, createJSONStorage, subscribeWithSelector } from 'zustand/middleware'
import { immer } from 'zustand/middleware/immer'
import type { VaultInfo } from '@/types'

export interface VaultStoreState {
  /**
   * List of all available vaults
   */
  vaults: VaultInfo[]

  /**
   * Currently active vault ID (set when entering a vault page)
   */
  activeVaultId: string | null

  /**
   * Loading state for initial vault list fetch
   */
  loading: boolean

  // Sync Actions
  setVaults: (vaults: VaultInfo[]) => void
  setActiveVaultId: (id: string | null) => void
  addVault: (vault: VaultInfo) => void
  removeVault: (id: string) => void
  updateVault: (id: string, patch: Partial<VaultInfo>) => void

  // Async Operations (replace VaultsProvider functionality)
  refreshVaults: () => Promise<void>
  addVaultAsync: (input: { repoPath: string; name?: string }) => Promise<VaultInfo>
  removeVaultAsync: (id: string) => Promise<void>
  pickRepoPath: () => Promise<string | null>
}

export const useVaultStore = create<VaultStoreState>()(
  persist(
    subscribeWithSelector(
      immer<VaultStoreState>((set, get) => ({
        vaults: [],
        activeVaultId: null,
        loading: true,

        setVaults: (vaults) =>
          set((state) => {
            state.vaults = vaults
            state.loading = false
          }),

        setActiveVaultId: (id) =>
          set((state) => {
            state.activeVaultId = id
          }),

        addVault: (vault) =>
          set((state) => {
            // Avoid duplicates
            if (!state.vaults.some((v) => v.id === vault.id)) {
              state.vaults.push(vault)
            }
          }),

        removeVault: (id) =>
          set((state) => {
            state.vaults = state.vaults.filter((v) => v.id !== id)
            // Clear activeVaultId if the removed vault was active
            if (state.activeVaultId === id) {
              state.activeVaultId = null
            }
          }),

        updateVault: (id, patch) =>
          set((state) => {
            const vault = state.vaults.find((v) => v.id === id)
            if (vault) {
              Object.assign(vault, patch)
            }
          }),

        // Async Operations
        refreshVaults: async () => {
          const { orpc } = await import('@/lib/orpcQuery')
          const vaults = (orpc as any).vaults
          if (!vaults?.list) {
            throw new Error('oRPC vaults namespace is unavailable')
          }
          const result = await vaults.list.call()
          get().setVaults(result)
        },

        addVaultAsync: async (input) => {
          const { orpc } = await import('@/lib/orpcQuery')
          const vaults = (orpc as any).vaults
          if (!vaults?.add) {
            throw new Error('oRPC vaults namespace is unavailable')
          }
          const vault = await vaults.add.call(input)
          get().addVault(vault)
          return vault
        },

        removeVaultAsync: async (id) => {
          const { orpc } = await import('@/lib/orpcQuery')
          const vaults = (orpc as any).vaults
          if (!vaults?.remove) {
            throw new Error('oRPC vaults namespace is unavailable')
          }
          await vaults.remove.call({ id })
          get().removeVault(id)
        },

        pickRepoPath: async () => {
          const api = (window as any).api
          const bridge = api?.vaults
          if (!bridge?.pickRepoPath) {
            throw new Error('vaults bridge is unavailable')
          }
          const result = await bridge.pickRepoPath()
          return result?.path ?? null
        }
      }))
    ),
    {
      name: 'rantnote.vaults',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Only persist activeVaultId, vaults will be loaded from backend on startup
      partialize: (state) => ({ activeVaultId: state.activeVaultId })
    }
  )
)

/**
 * Selector: Get the current active vault object
 */
export function selectActiveVault(state: VaultStoreState): VaultInfo | null {
  if (!state.activeVaultId) return null
  return state.vaults.find((v) => v.id === state.activeVaultId) ?? null
}

/**
 * Hook to access vault async operations
 * Replaces useVaults() from VaultsProvider
 */
export function useVaultOperations() {
  return {
    refreshVaults: useVaultStore((s) => s.refreshVaults),
    addVault: useVaultStore((s) => s.addVaultAsync),
    removeVault: useVaultStore((s) => s.removeVaultAsync),
    pickRepoPath: useVaultStore((s) => s.pickRepoPath)
  }
}
