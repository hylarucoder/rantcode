import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

type AppState = {
  activeVaultId: string | null
  setActiveVaultId: (id: string | null) => void
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      activeVaultId: null,
      setActiveVaultId: (id) => set({ activeVaultId: id })
    }),
    {
      name: 'rantnote.app',
      version: 1,
      storage: createJSONStorage(() => localStorage)
    }
  )
)
