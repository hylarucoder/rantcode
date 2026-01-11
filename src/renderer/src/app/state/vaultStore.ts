/**
 * Vault Store
 *
 * Minimal Zustand store for vault bridge operations only.
 * Vault list is now managed by TanStack Query (useVaultsQuery).
 * activeVaultId is managed in appStore (Route-Drive pattern).
 */

import { create } from 'zustand'

/**
 * State for vault bridge operations that require direct access to electron APIs.
 * These are not standard CRUD operations and need to be kept separate from Query.
 */
export interface VaultStoreState {
  /**
   * Open native file picker to select a repository path.
   * This is a bridge operation, not server state.
   */
  pickRepoPath: () => Promise<string | null>
}

export const useVaultStore = create<VaultStoreState>()(() => ({
  pickRepoPath: async () => {
    const api = (window as unknown as { api?: { vaults?: { pickRepoPath: () => Promise<{ path: string } | null> } } }).api
    const bridge = api?.vaults
    if (!bridge?.pickRepoPath) {
      throw new Error('vaults bridge is unavailable')
    }
    const result = await bridge.pickRepoPath()
    return result?.path ?? null
  }
}))

/**
 * Hook to access vault bridge operations
 */
export function useVaultBridge() {
  return {
    pickRepoPath: useVaultStore((s) => s.pickRepoPath)
  }
}
