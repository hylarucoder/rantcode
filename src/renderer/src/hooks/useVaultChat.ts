import { useEffect, useRef } from 'react'

import { useQueryClient } from '@tanstack/react-query'

import { useActiveVaultIdOptional } from '@/hooks/useActiveVault'
import { getLogger } from '@/lib/logger'
import type { Message, Session } from '@/features/workspace/types'
import type { RunnerEvent } from '@shared/types/webui'

import {
  sessionKeys,
  useAppendMessagesMutation,
  useCreateSessionMutation,
  useDeleteSessionMutation,
  useSessionsQuery,
  useSyncMessageMutation,
  useUpdateSessionMutation
} from '@/features/workspace/api/sessionsQuery'
import { appendDeltaToMessage, useSessionEventStream } from './useSessionEventStream'
import { EMPTY_CHAT_UI_STATE, useChatUIStore } from '@renderer/store'

const log = getLogger('workspace.chat')

// Stable empty sessions array
export const EMPTY_SESSIONS: Session[] = []

const SYNC_DEBOUNCE_MS = 500

/** Input type for creating a new session */
type SessionInput = Omit<Session, 'id'> & { id?: string }

/**
 * Vault chat hook - Hybrid Mode
 *
 * Composes:
 * - TanStack Query for session data (Source of Truth)
 * - Zustand for UI state (activeSessionId, streamingMessageId)
 * - Event streaming via useSessionEventStream
 *
 * @param vaultIdOverride - Optional vault ID override (for Quick Assistant)
 */
export function useVaultChat(vaultIdOverride?: string) {
  const activeVaultId = useActiveVaultIdOptional()
  const vaultId = vaultIdOverride ?? activeVaultId
  const queryClient = useQueryClient()

  if (!vaultId) {
    throw new Error('useVaultChat requires vaultId via parameter or VaultProvider')
  }

  // === Query Layer ===
  const sessionsQuery = useSessionsQuery(vaultId)
  const sessions = sessionsQuery.data ?? EMPTY_SESSIONS
  const loaded = !sessionsQuery.isLoading

  // === Event Streaming ===
  useSessionEventStream(vaultId)

  // === UI State from Zustand ===
  const uiState = useChatUIStore((s) => s.projects[vaultId] ?? EMPTY_CHAT_UI_STATE)
  const ensure = useChatUIStore((s) => s.ensure)
  const setActiveSessionIdStore = useChatUIStore((s) => s.setActiveSessionId)
  const setStreamingMessageIdStore = useChatUIStore((s) => s.setStreamingMessageId)
  const updateTraceIndex = useChatUIStore((s) => s.updateTraceIndex)
  const clearTraceIndex = useChatUIStore((s) => s.clearTraceIndex)

  // Ensure UI state exists
  const ensuredRef = useRef(false)
  useEffect(() => {
    if (!ensuredRef.current) {
      ensure(vaultId)
      ensuredRef.current = true
    }
  }, [vaultId, ensure])

  // Default to first session if no active session
  const activeSessionId = uiState.activeSessionId ?? sessions[0]?.id ?? null

  // === Mutations ===
  const createSession = useCreateSessionMutation(vaultId)
  const deleteSession = useDeleteSessionMutation(vaultId)
  const updateSession = useUpdateSessionMutation(vaultId)
  const appendMessagesMutation = useAppendMessagesMutation(vaultId)
  const syncMessage = useSyncMessageMutation(vaultId)

  // === Actions ===

  const setActiveSessionId = (sessionId: string) => {
    setActiveSessionIdStore(vaultId, sessionId)
  }

  const setStreamingMessageId = (messageId: string | null) => {
    setStreamingMessageIdStore(vaultId, messageId)
  }

  const addSession = async (sessionInput: SessionInput): Promise<Session> => {
    const result = await createSession.mutateAsync({
      title: sessionInput.title,
      messages: sessionInput.messages
    })
    // Set as active session
    setActiveSessionIdStore(vaultId, result.id)
    return result
  }

  const removeSession = async (sessionId: string) => {
    await deleteSession.mutateAsync(sessionId)
    // Clear trace index for this session
    clearTraceIndex(vaultId, sessionId)
    // If deleted session was active, switch to first
    if (uiState.activeSessionId === sessionId) {
      const remaining = sessions.filter((s) => s.id !== sessionId)
      setActiveSessionIdStore(vaultId, remaining[0]?.id ?? null)
    }
  }

  const updateSessionTitle = async (sessionId: string, title: string) => {
    await updateSession.mutateAsync({ sessionId, title })
  }

  const archiveSession = async (sessionId: string, archived: boolean) => {
    await updateSession.mutateAsync({ sessionId, archived })
  }

  const appendMessages = async (sessionId: string, messages: Message[]) => {
    // Update trace index for new messages
    const session = sessions.find((s) => s.id === sessionId)
    if (session) {
      messages.forEach((msg, idx) => {
        if (msg.traceId) {
          updateTraceIndex(vaultId, msg.traceId, {
            sessionId,
            messageIndex: session.messages.length + idx
          })
        }
      })
    }

    await appendMessagesMutation.mutateAsync({ sessionId, messages })
  }

  const setSessions = (newSessions: Session[]) => {
    // Directly update query cache (for compatibility)
    queryClient.setQueryData(sessionKeys.all(vaultId), newSessions)
  }

  const reload = () => {
    sessionsQuery.refetch()
  }

  /**
   * Apply a batch of runner events to the session
   * This updates the Query cache directly
   */
  const applyRunnerEventsBatch = (events: RunnerEvent[]) => {
    if (events.length === 0) return

    queryClient.setQueryData<Session[]>(sessionKeys.all(vaultId), (oldSessions) => {
      if (!oldSessions) return oldSessions

      let result = oldSessions
      for (const event of events) {
        const updated = appendDeltaToMessage(result, event)
        if (updated) result = updated
      }
      return result
    })
  }

  /**
   * Apply a single runner event
   */
  const applyRunnerEvent = (event: RunnerEvent) => {
    applyRunnerEventsBatch([event])
  }

  /**
   * Sync session to backend
   */
  const syncToBackend = async (sessionId: string) => {
    const session = sessions.find((s) => s.id === sessionId)
    if (!session) return

    try {
      await updateSession.mutateAsync({
        sessionId,
        title: session.title
      })
      log.info('session-synced', { vaultId, sessionId })
    } catch (err) {
      log.error('session-sync-failed', err instanceof Error ? err : undefined, {
        vaultId,
        sessionId
      })
    }
  }

  /**
   * Sync a specific message to backend
   */
  const syncMessageToBackend = (sessionId: string, messageId: string, immediate = false) => {
    const session = sessions.find((s) => s.id === sessionId)
    if (!session) return

    const message = session.messages.find((m) => m.id === messageId)
    if (!message) return

    const doSync = () => {
      syncMessage.mutate({
        sessionId,
        messageId,
        patch: {
          content: message.content,
          status: message.status,
          logs: message.logs,
          output: message.output,
          errorMessage: message.errorMessage,
          runner: message.runner
        }
      })
    }

    if (immediate) {
      doSync()
    } else {
      setTimeout(doSync, SYNC_DEBOUNCE_MS)
    }
  }

  return {
    // Data (from Query)
    sessions,
    activeSessionId,
    loaded,

    // UI state
    streamingMessageId: uiState.streamingMessageId,
    traceIndex: uiState.traceIndex,

    // Actions
    ensure: () => ensure(vaultId),
    reload,
    setSessions,
    setActiveSessionId,
    setStreamingMessageId,

    // CRUD
    addSession,
    removeSession,
    updateSessionTitle,
    archiveSession,
    appendMessages,

    // Runner event handling (for backward compatibility)
    applyRunnerEvent,
    applyRunnerEventsBatch,

    // Sync
    syncToBackend,
    syncMessageToBackend
  }
}
