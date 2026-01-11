import { create } from 'zustand'
import { persist, createJSONStorage, subscribeWithSelector } from 'zustand/middleware'
import { immer } from 'zustand/middleware/immer'

/**
 * ChatUI Store - UI state only
 *
 * Session data is now managed by TanStack Query (see sessionsQuery.ts)
 * This store only contains UI-related state:
 * - activeSessionId: currently selected session
 * - streamingMessageId: message currently receiving streaming updates
 * - traceIndex: fast lookup for traceId -> message location
 */
export interface ChatUIProjectState {
  activeSessionId: string | null
  streamingMessageId: string | null
  // Index for fast message lookup by traceId
  traceIndex: Record<string, { sessionId: string; messageIndex: number }>
}

export interface ChatUIStoreState {
  projects: Record<string, ChatUIProjectState>
  ensure: (vaultId: string) => void
  setActiveSessionId: (vaultId: string, sessionId: string | null) => void
  setStreamingMessageId: (vaultId: string, messageId: string | null) => void
  updateTraceIndex: (
    vaultId: string,
    traceId: string,
    ref: { sessionId: string; messageIndex: number }
  ) => void
  clearTraceIndex: (vaultId: string, sessionId?: string) => void
  reset: (vaultId: string) => void
}

const defaultState = (): ChatUIProjectState => ({
  activeSessionId: null,
  streamingMessageId: null,
  traceIndex: {}
})

export const useChatUIStore = create<ChatUIStoreState>()(
  persist(
    subscribeWithSelector(
      immer<ChatUIStoreState>((set) => ({
        projects: {},

        ensure: (vaultId) =>
          set((state) => {
            if (!state.projects[vaultId]) {
              state.projects[vaultId] = defaultState()
            }
          }),

        setActiveSessionId: (vaultId, sessionId) =>
          set((state) => {
            const ws = state.projects[vaultId]
            if (ws) ws.activeSessionId = sessionId
          }),

        setStreamingMessageId: (vaultId, messageId) =>
          set((state) => {
            const ws = state.projects[vaultId]
            if (ws) ws.streamingMessageId = messageId
          }),

        updateTraceIndex: (vaultId, traceId, ref) =>
          set((state) => {
            const ws = state.projects[vaultId]
            if (ws) ws.traceIndex[traceId] = ref
          }),

        clearTraceIndex: (vaultId, sessionId) =>
          set((state) => {
            const ws = state.projects[vaultId]
            if (!ws) return
            
            if (sessionId) {
              // Clear only entries for specific session
              const keysToDelete = Object.entries(ws.traceIndex)
                .filter(([, ref]) => ref.sessionId === sessionId)
                .map(([key]) => key)
              for (const key of keysToDelete) {
                delete ws.traceIndex[key]
              }
            } else {
              // Clear all
              ws.traceIndex = {}
            }
          }),

        reset: (vaultId) =>
          set((state) => {
            delete state.projects[vaultId]
          })
      }))
    ),
    {
      name: 'rantnote.workspace.chat-ui',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Only persist activeSessionId, not ephemeral state
      partialize: (state) => ({
        projects: Object.fromEntries(
          Object.entries(state.projects).map(([k, v]) => [
            k,
            { activeSessionId: v.activeSessionId, streamingMessageId: null, traceIndex: {} }
          ])
        )
      }),
      // On rehydration, ensure clean state
      onRehydrateStorage: () => (state) => {
        if (!state) return
        // Clear streaming state on reload (can't be streaming after app restart)
        for (const vaultId in state.projects) {
          state.projects[vaultId].streamingMessageId = null
          state.projects[vaultId].traceIndex = {}
        }
      }
    }
  )
)

// Stable empty reference for selectors
export const EMPTY_CHAT_UI_STATE: ChatUIProjectState = {
  activeSessionId: null,
  streamingMessageId: null,
  traceIndex: {}
}
