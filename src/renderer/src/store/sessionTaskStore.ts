/**
 * SessionTask Store
 *
 * UI state management for SessionTask architecture.
 * Coordinates with TanStack Query for server state and Zustand for ephemeral UI state.
 *
 * Architecture:
 * - Server state (tasks, runs, turns) → TanStack Query (sessionsTaskQuery.ts)
 * - UI state (activeTaskId, streaming) → This Zustand store
 *
 * This follows the "Hybrid" pattern from state management standards.
 */

import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import { immer } from 'zustand/middleware/immer'
import type {
  SessionTurnOutput,
  RunnerEvent
} from '@shared/schemas/session'

// ============================================================================
// Types
// ============================================================================

/**
 * Per-vault session task UI state
 */
export interface SessionTaskVaultState {
  /** Currently active/selected session task ID */
  activeSessionTaskId: string | null
  
  /** ID of the turn currently receiving streaming updates */
  streamingTurnId: string | null
  
  /** Optimistic output for streaming turn (accumulated from events) */
  streamingOutput: SessionTurnOutput | null
  
  /** Fast lookup: traceId → { taskId, turnId } */
  traceIndex: Record<string, { taskId: string; turnId: string }>
}

/**
 * Top-level store state
 */
export interface SessionTaskStoreState {
  vaults: Record<string, SessionTaskVaultState>
  
  // Vault initialization
  ensure: (vaultId: string) => void
  reset: (vaultId: string) => void
  
  // Active task management
  setActiveSessionTaskId: (vaultId: string, taskId: string | null) => void
  
  // Streaming state management
  startStreaming: (vaultId: string, turnId: string, traceId: string, taskId: string) => void
  applyRunnerEvent: (vaultId: string, event: RunnerEvent) => void
  stopStreaming: (vaultId: string) => void
  
  // Trace index management
  updateTraceIndex: (vaultId: string, traceId: string, ref: { taskId: string; turnId: string }) => void
  clearTraceIndex: (vaultId: string, taskId?: string) => void
  lookupByTraceId: (vaultId: string, traceId: string) => { taskId: string; turnId: string } | undefined
}

// ============================================================================
// Default State
// ============================================================================

const defaultVaultState = (): SessionTaskVaultState => ({
  activeSessionTaskId: null,
  streamingTurnId: null,
  streamingOutput: null,
  traceIndex: {}
})

// ============================================================================
// Store Implementation
// ============================================================================

export const useSessionTaskStore = create<SessionTaskStoreState>()(
  subscribeWithSelector(
    immer<SessionTaskStoreState>((set, get) => ({
      vaults: {},

      ensure: (vaultId) =>
        set((state) => {
          if (!state.vaults[vaultId]) {
            state.vaults[vaultId] = defaultVaultState()
          }
        }),

      reset: (vaultId) =>
        set((state) => {
          delete state.vaults[vaultId]
        }),

      setActiveSessionTaskId: (vaultId, taskId) =>
        set((state) => {
          const vault = state.vaults[vaultId]
          if (vault) vault.activeSessionTaskId = taskId
        }),

      startStreaming: (vaultId, turnId, traceId, taskId) =>
        set((state) => {
          const vault = state.vaults[vaultId]
          if (!vault) return
          
          vault.streamingTurnId = turnId
          vault.streamingOutput = { content: '' }
          vault.traceIndex[traceId] = { taskId, turnId }
        }),

      applyRunnerEvent: (vaultId, event) =>
        set((state) => {
          const vault = state.vaults[vaultId]
          if (!vault || !vault.streamingOutput) return

          // DEBUG: Log every event applied
          console.log('[SessionTaskStore] applyRunnerEvent:', event.type, event)

          switch (event.type) {
            case 'text_delta':
              // DEBUG: Log the delta being added
              console.log('[SessionTaskStore] Adding delta:', JSON.stringify(event.delta).slice(0, 100))
              vault.streamingOutput.content = 
                (vault.streamingOutput.content || '') + event.delta
              break

            case 'text_replace':
              // Full content replacement (not incremental delta)
              // Used when source sends cumulative content (non-delta snapshots)
              vault.streamingOutput.content = event.text
              break

            case 'tool_call':
              vault.streamingOutput.toolCalls = vault.streamingOutput.toolCalls || []
              vault.streamingOutput.toolCalls.push({
                id: event.id,
                toolName: event.toolName,
                input: event.input,
                output: event.output
              })
              break

            case 'artifact':
              vault.streamingOutput.artifacts = vault.streamingOutput.artifacts || []
              vault.streamingOutput.artifacts.push({
                id: event.id,
                kind: event.kind,
                path: event.path,
                preview: event.preview
              })
              break
          }
        }),

      stopStreaming: (vaultId) =>
        set((state) => {
          const vault = state.vaults[vaultId]
          if (!vault) return
          
          vault.streamingTurnId = null
          vault.streamingOutput = null
        }),

      updateTraceIndex: (vaultId, traceId, ref) =>
        set((state) => {
          const vault = state.vaults[vaultId]
          if (vault) vault.traceIndex[traceId] = ref
        }),

      clearTraceIndex: (vaultId, taskId) =>
        set((state) => {
          const vault = state.vaults[vaultId]
          if (!vault) return

          if (taskId) {
            // Clear only entries for specific task
            const keysToDelete = Object.entries(vault.traceIndex)
              .filter(([, ref]) => ref.taskId === taskId)
              .map(([key]) => key)
            for (const key of keysToDelete) {
              delete vault.traceIndex[key]
            }
          } else {
            vault.traceIndex = {}
          }
        }),

      lookupByTraceId: (vaultId, traceId) => {
        const vault = get().vaults[vaultId]
        return vault?.traceIndex[traceId]
      }
    }))
  )
)

// ============================================================================
// Selector Factories
// ============================================================================

/**
 * Empty reference for stable selector returns
 */
export const EMPTY_SESSION_TASK_STATE: SessionTaskVaultState = {
  activeSessionTaskId: null,
  streamingTurnId: null,
  streamingOutput: null,
  traceIndex: {}
}

/**
 * Select vault state with stable empty reference
 */
export const selectVaultState = (vaultId: string | undefined) => 
  (state: SessionTaskStoreState): SessionTaskVaultState => {
    if (!vaultId) return EMPTY_SESSION_TASK_STATE
    return state.vaults[vaultId] ?? EMPTY_SESSION_TASK_STATE
  }

/**
 * Select active session task ID
 */
export const selectActiveSessionTaskId = (vaultId: string | undefined) =>
  (state: SessionTaskStoreState): string | null => {
    if (!vaultId) return null
    return state.vaults[vaultId]?.activeSessionTaskId ?? null
  }

/**
 * Select streaming turn ID
 */
export const selectStreamingTurnId = (vaultId: string | undefined) =>
  (state: SessionTaskStoreState): string | null => {
    if (!vaultId) return null
    return state.vaults[vaultId]?.streamingTurnId ?? null
  }

/**
 * Select streaming output
 */
export const selectStreamingOutput = (vaultId: string | undefined) =>
  (state: SessionTaskStoreState): SessionTurnOutput | null => {
    if (!vaultId) return null
    return state.vaults[vaultId]?.streamingOutput ?? null
  }

/**
 * Check if a specific turn is currently streaming
 */
export const selectIsTurnStreaming = (vaultId: string | undefined, turnId: string) =>
  (state: SessionTaskStoreState): boolean => {
    if (!vaultId) return false
    return state.vaults[vaultId]?.streamingTurnId === turnId
  }
