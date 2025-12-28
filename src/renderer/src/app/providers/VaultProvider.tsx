import { createContext, useContext } from 'react'

export const VaultContext = createContext<{ vaultId: string } | undefined>(undefined)

export function VaultProvider({
  vaultId,
  children
}: {
  vaultId: string
  children: React.ReactNode
}) {
  return <VaultContext.Provider value={{ vaultId }}>{children}</VaultContext.Provider>
}

export function useVault(): { vaultId: string } {
  const ctx = useContext(VaultContext)
  if (!ctx) {
    throw new Error('useVault must be used within VaultProvider')
  }
  return ctx
}
