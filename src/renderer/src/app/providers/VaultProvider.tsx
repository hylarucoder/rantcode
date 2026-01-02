import { createContext, useContext, useEffect } from 'react'
import { useVaultStore } from '@/app/state/vaultStore'
import { orpc } from '@/lib/orpcQuery'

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

    // Set active vault in backend for operations like YouTube download
    orpc.vaults.setActive.call({ vaultId }).catch((err) => {
      console.error('Failed to set active vault in backend:', err)
    })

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
