/**
 * Zustand store for managing prompt templates
 */

import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { immer } from 'zustand/middleware/immer'
import type { PromptConfig, PromptType, PromptsLibrary } from '@shared/prompts'
import { INITIAL_SYSTEM_PROMPTS } from '@shared/prompts'

interface PromptsState {
  library: PromptsLibrary

  // CRUD operations
  addPrompt: (prompt: Omit<PromptConfig, 'id' | 'createdAt' | 'updatedAt'>) => string
  updatePrompt: (id: string, updates: Partial<PromptConfig>) => void
  deletePrompt: (id: string) => void
  duplicatePrompt: (id: string) => string

  // Queries
  getPromptsByType: (type: PromptType) => PromptConfig[]
  getPromptById: (id: string) => PromptConfig | undefined
}

// Create initial library from system prompts
const createInitialLibrary = (): PromptsLibrary => ({
  prompts: Object.fromEntries(INITIAL_SYSTEM_PROMPTS.map((p) => [p.id, p])),
  activePromptIds: {}
})

export const usePromptsStore = create<PromptsState>()(
  persist(
    immer((set, get) => ({
      library: createInitialLibrary(),

      addPrompt: (promptData) => {
        const id = `custom.${Date.now()}`
        const now = Date.now()
        set((state) => {
          state.library.prompts[id] = {
            ...promptData,
            id,
            createdAt: now,
            updatedAt: now
          }
        })
        return id
      },

      updatePrompt: (id, updates) => {
        set((state) => {
          const prompt = state.library.prompts[id]
          if (prompt && !prompt.isSystem) {
            Object.assign(prompt, updates, { updatedAt: Date.now() })
          }
        })
      },

      deletePrompt: (id) => {
        set((state) => {
          const prompt = state.library.prompts[id]
          if (prompt && !prompt.isSystem) {
            delete state.library.prompts[id]
          }
        })
      },

      duplicatePrompt: (id) => {
        const original = get().library.prompts[id]
        if (!original) return ''

        const newId = `copy.${id}.${Date.now()}`
        const now = Date.now()
        set((state) => {
          state.library.prompts[newId] = {
            ...original,
            id: newId,
            purpose: `${original.purpose} (副本)`,
            isSystem: false,
            createdAt: now,
            updatedAt: now
          }
        })
        return newId
      },

      getPromptsByType: (type) => {
        return Object.values(get().library.prompts).filter((p) => p.type === type)
      },

      getPromptById: (id) => {
        return get().library.prompts[id]
      }
    })),
    {
      name: 'rantnote.prompts-library',
      version: 1,
      storage: createJSONStorage(() => localStorage)
    }
  )
)
