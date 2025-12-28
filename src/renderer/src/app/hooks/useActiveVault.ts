/**
 * Active Vault Hooks
 *
 * Convenience hooks for accessing the currently active vault from the VaultStore.
 * These replace the need to use useVault() context in most cases.
 */

import { useVaultStore, selectActiveVault } from '@/app/state/vaultStore'
import type { VaultInfo } from '@/types'

/**
 * Get the current active vault ID.
 * Throws if no vault is active (should only be used within vault pages).
 */
export function useActiveVaultId(): string {
  const id = useVaultStore((s) => s.activeVaultId)
  if (!id) {
    throw new Error(
      'useActiveVaultId: No active vault. This hook must be used within a vault page.'
    )
  }
  return id
}

/**
 * Get the current active vault ID, or null if none is active.
 * Safe to use anywhere, including outside vault pages.
 */
export function useActiveVaultIdOptional(): string | null {
  return useVaultStore((s) => s.activeVaultId)
}

/**
 * Get the current active vault object.
 * Throws if no vault is active or vault not found.
 */
export function useActiveVault(): VaultInfo {
  const vault = useVaultStore(selectActiveVault)
  if (!vault) {
    throw new Error(
      'useActiveVault: Active vault not found. This hook must be used within a vault page.'
    )
  }
  return vault
}

/**
 * Get the current active vault object, or null if none is active.
 * Safe to use anywhere.
 */
export function useActiveVaultOptional(): VaultInfo | null {
  return useVaultStore(selectActiveVault)
}

/**
 * Get all available vaults
 */
export function useVaultList(): VaultInfo[] {
  return useVaultStore((s) => s.vaults)
}

/**
 * Get vault loading state
 */
export function useVaultLoading(): boolean {
  return useVaultStore((s) => s.loading)
}
