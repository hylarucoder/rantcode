import { createContext, useContext, useEffect, useState } from 'react'
import { useAppStore } from '@renderer/store'
import { orpc } from '@/lib/orpcQuery'

export const VaultContext = createContext<{ vaultId: string } | undefined>(undefined)

export function VaultProvider({
  vaultId,
  children
}: {
  vaultId: string
  children: React.ReactNode
}) {
  const setActiveVaultId = useAppStore((s) => s.setActiveVaultId)
  const [isReady, setIsReady] = useState(false)

  // Sync activeVaultId to store and backend when provider mounts
  useEffect(() => {
    setActiveVaultId(vaultId)
    setIsReady(false)

    // Set active vault in backend for operations like YouTube download
    orpc.vaults.setActive
      .call({ vaultId })
      .then(() => {
        setIsReady(true)
      })
      .catch((err) => {
        console.error('Failed to set active vault in backend:', err)
        // Still allow rendering even if backend fails
        setIsReady(true)
      })

    return () => {
      // Clear activeVaultId on unmount (optional, depends on desired behavior)
      // For now we don't clear it to support Quick Assistant remembering last vault
    }
  }, [vaultId, setActiveVaultId])

  // Wait for backend to be ready before rendering children
  if (!isReady) {
    return null
  }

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
