/**
 * Active Vault Hooks
 *
 * Convenience hooks for accessing the currently active vault.
 * activeVaultId is sourced from appStore (Route-Drive pattern).
 * Vaults list is sourced from vaultStore.
 */

import { useAppStore } from '@/app/state/appStore'
import { useVaultStore } from '@/app/state/vaultStore'
import type { VaultInfo } from '@/types'

/**
 * Get the current active vault ID.
 * Throws if no vault is active (should only be used within vault pages).
 */
export function useActiveVaultId(): string {
  const id = useAppStore((s) => s.activeVaultId)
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
  return useAppStore((s) => s.activeVaultId)
}

/**
 * Get the current active vault object.
 * Throws if no vault is active or vault not found.
 */
export function useActiveVault(): VaultInfo {
  const activeVaultId = useAppStore((s) => s.activeVaultId)
  const vaults = useVaultStore((s) => s.vaults)
  const vault = activeVaultId ? vaults.find((v) => v.id === activeVaultId) ?? null : null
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
  const activeVaultId = useAppStore((s) => s.activeVaultId)
  const vaults = useVaultStore((s) => s.vaults)
  return activeVaultId ? vaults.find((v) => v.id === activeVaultId) ?? null : null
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

