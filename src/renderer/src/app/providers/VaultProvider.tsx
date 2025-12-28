import { createContext, useContext, useEffect } from 'react'
import { useVaultStore } from '@/app/state/vaultStore'

export const VaultContext = createContext<{ vaultId: string } | undefined>(undefined)

export function VaultProvider({
  vaultId,
  children
}: {
  vaultId: string
  children: React.ReactNode
}) {
  const setActiveVaultId = useVaultStore((s) => s.setActiveVaultId)

  // Sync activeVaultId to store when provider mounts/unmounts
  useEffect(() => {
    setActiveVaultId(vaultId)
    return () => {
      // Clear activeVaultId on unmount (optional, depends on desired behavior)
      // For now we don't clear it to support Quick Assistant remembering last vault
    }
  }, [vaultId, setActiveVaultId])

  return <VaultContext.Provider value={{ vaultId }}>{children}</VaultContext.Provider>
}

export function useVault(): { vaultId: string } {
  const ctx = useContext(VaultContext)
  if (!ctx) {
    throw new Error('useVault must be used within VaultProvider')
  }
  return ctx
}

/**
 * Optional version for components that may be outside VaultProvider
 * or hooks that support vaultIdOverride parameter
 */
export function useVaultOptional(): { vaultId: string } | null {
  return useContext(VaultContext) ?? null
}
