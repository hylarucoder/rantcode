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
import type { SessionTurnOutput, RunnerEvent } from '@shared/schemas/session'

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
  updateTraceIndex: (
    vaultId: string,
    traceId: string,
    ref: { taskId: string; turnId: string }
  ) => void
  clearTraceIndex: (vaultId: string, taskId?: string) => void
  lookupByTraceId: (
    vaultId: string,
    traceId: string
  ) => { taskId: string; turnId: string } | undefined
}

// ============================================================================
// Default State
// ============================================================================

function defaultVaultState(): SessionTaskVaultState {
  return {
    activeSessionTaskId: null,
    streamingTurnId: null,
    streamingOutput: null,
    traceIndex: {}
  }
}

/**
 * Helper: Execute callback with vault state, no-op if vault doesn't exist
 */
function withVault(
  state: { vaults: Record<string, SessionTaskVaultState> },
  vaultId: string,
  fn: (vault: SessionTaskVaultState) => void
): void {
  const vault = state.vaults[vaultId]
  if (vault) fn(vault)
}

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
        set((state) => withVault(state, vaultId, (v) => (v.activeSessionTaskId = taskId))),

      startStreaming: (vaultId, turnId, traceId, taskId) =>
        set((state) =>
          withVault(state, vaultId, (v) => {
            v.streamingTurnId = turnId
            v.streamingOutput = { content: '' }
            v.traceIndex[traceId] = { taskId, turnId }
          })
        ),

      applyRunnerEvent: (vaultId, event) =>
        set((state) =>
          withVault(state, vaultId, (v) => {
            if (!v.streamingOutput) return

            switch (event.type) {
              case 'text_delta':
                v.streamingOutput.content = (v.streamingOutput.content || '') + event.delta
                break
              case 'text_replace':
                v.streamingOutput.content = event.text
                break
              case 'thinking_delta':
                v.streamingOutput.thinking = (v.streamingOutput.thinking || '') + event.delta
                break
              case 'thinking_replace':
                v.streamingOutput.thinking = event.text
                break
              case 'tool_call':
                v.streamingOutput.toolCalls = v.streamingOutput.toolCalls || []
                v.streamingOutput.toolCalls.push({
                  id: event.id,
                  toolName: event.toolName,
                  input: event.input,
                  output: event.output
                })
                break
              case 'artifact':
                v.streamingOutput.artifacts = v.streamingOutput.artifacts || []
                v.streamingOutput.artifacts.push({
                  id: event.id,
                  kind: event.kind,
                  path: event.path,
                  preview: event.preview
                })
                break
            }
          })
        ),

      stopStreaming: (vaultId) =>
        set((state) =>
          withVault(state, vaultId, (v) => {
            v.streamingTurnId = null
            v.streamingOutput = null
          })
        ),

      updateTraceIndex: (vaultId, traceId, ref) =>
        set((state) => withVault(state, vaultId, (v) => (v.traceIndex[traceId] = ref))),

      clearTraceIndex: (vaultId, taskId) =>
        set((state) =>
          withVault(state, vaultId, (v) => {
            if (!taskId) {
              v.traceIndex = {}
              return
            }
            for (const [key, ref] of Object.entries(v.traceIndex)) {
              if (ref.taskId === taskId) delete v.traceIndex[key]
            }
          })
        ),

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
 * Helper: Create a vault selector with null/undefined handling
 */
function createVaultSelector<T>(
  fallback: T,
  fn: (vault: SessionTaskVaultState) => T
): (vaultId: string | undefined) => (state: SessionTaskStoreState) => T {
  return (vaultId) => (state) => {
    if (!vaultId) return fallback
    const vault = state.vaults[vaultId]
    return vault ? fn(vault) : fallback
  }
}

/** Select vault state with stable empty reference */
export const selectVaultState = createVaultSelector(EMPTY_SESSION_TASK_STATE, (v) => v)

/** Select active session task ID */
export const selectActiveSessionTaskId = createVaultSelector(null, (v) => v.activeSessionTaskId)

/** Select streaming turn ID */
export const selectStreamingTurnId = createVaultSelector(null, (v) => v.streamingTurnId)

/** Select streaming output */
export const selectStreamingOutput = createVaultSelector(null, (v) => v.streamingOutput)

/** Check if a specific turn is currently streaming */
export const selectIsTurnStreaming =
  (vaultId: string | undefined, turnId: string) =>
  (state: SessionTaskStoreState): boolean => {
    if (!vaultId) return false
    return state.vaults[vaultId]?.streamingTurnId === turnId
  }
