import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { RunnerEvent } from '@shared/types/webui'
import type { Session, Message } from '@/features/workspace/types'
import { sessionKeys } from '@/features/workspace/api/sessionsQuery'
import { useAgentRunner } from './useAgentRunner'
import { getLogger } from '@/lib/logger'

const log = getLogger('workspace.session-stream')

/**
 * Apply a single RunnerEvent to a Message
 */
function applyEventToMessage(msg: Message, event: RunnerEvent): Message {
  switch (event.type) {
    case 'context':
      return { ...msg, contextId: event.contextId }
    case 'log': {
      const entry = {
        id: `${event.traceId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        stream: event.stream,
        text: event.data,
        timestamp: Date.now()
      } as const
      return { ...msg, logs: [...(msg.logs ?? []), entry] }
    }
    case 'text': {
      const nextOutput = event.delta ? `${msg.output ?? ''}${event.text}` : event.text
      return { ...msg, output: nextOutput }
    }
    case 'claude_message':
      if (event.messageType === 'assistant' && event.content) {
        return { ...msg, output: event.content }
      }
      return msg
    case 'error':
      return { ...msg, status: 'error', errorMessage: event.message }
    case 'exit':
      return { ...msg, status: event.code === 0 ? 'success' : 'error' }
    default:
      return msg
  }
}

/**
 * Merge streaming event delta into Query cache
 * Returns undefined if sessions not loaded yet (protects cache)
 */
export function appendDeltaToMessage(
  sessions: Session[] | undefined,
  event: RunnerEvent
): Session[] | undefined {
  // Guard: don't overwrite unloaded cache
  if (!sessions) return undefined

  return sessions.map((session) => {
    // Find message with matching traceId
    const msgIndex = session.messages.findIndex((m) => m.traceId === event.traceId)
    if (msgIndex === -1) return session

    const msg = session.messages[msgIndex]
    const updatedMsg = applyEventToMessage(msg, event)

    // No change, skip update
    if (updatedMsg === msg) return session

    const newMessages = [...session.messages]
    newMessages[msgIndex] = updatedMsg

    // If context event, also update runnerContexts
    const newRunnerContexts =
      event.type === 'context' && event.contextId && msg.runner
        ? { ...session.runnerContexts, [msg.runner]: event.contextId }
        : session.runnerContexts

    return {
      ...session,
      messages: newMessages,
      runnerContexts: newRunnerContexts
    }
  })
}

/**
 * Shadow Cache Pattern - Event Streaming to Query Cache
 *
 * Handles:
 * 1. Race conditions when events arrive before initial fetch completes
 * 2. Batch merging for performance
 *
 * Note: Events are processed in order of arrival. The current RunnerEvent
 * schema doesn't include an index field, so we rely on IPC ordering.
 */
export function useSessionEventStream(vaultId: string | null) {
  const queryClient = useQueryClient()
  const { subscribe } = useAgentRunner()

  // Buffer for events that arrive before sessions are loaded
  const preLoadBufferRef = useRef<Map<string, RunnerEvent[]>>(new Map())

  useEffect(() => {
    if (!vaultId) return

    const buffer = preLoadBufferRef.current

    const handleEvent = (event: RunnerEvent) => {
      const sessions = queryClient.getQueryData<Session[]>(sessionKeys.all(vaultId))

      // Case 1: Initial fetch not complete, buffer event
      if (sessions === undefined) {
        const pending = buffer.get(event.traceId) ?? []
        pending.push(event)
        buffer.set(event.traceId, pending)
        log.debug('event-buffered-pre-load', { traceId: event.traceId, type: event.type })
        return
      }

      // Case 2: Normal case, apply event directly
      queryClient.setQueryData<Session[]>(sessionKeys.all(vaultId), (old) =>
        appendDeltaToMessage(old, event)
      )
    }

    const unsubscribe = subscribe(handleEvent)

    return () => {
      unsubscribe()
    }
  }, [vaultId, queryClient, subscribe])

  // Replay buffered events when sessions query completes
  useEffect(() => {
    if (!vaultId) return

    const sessions = queryClient.getQueryData<Session[]>(sessionKeys.all(vaultId))
    if (!sessions) return

    const buffer = preLoadBufferRef.current
    if (buffer.size === 0) return

    log.info('replaying-buffered-events', { traceCount: buffer.size })

    // Replay all buffered events in order
    for (const [traceId, pending] of buffer.entries()) {
      for (const event of pending) {
        queryClient.setQueryData<Session[]>(sessionKeys.all(vaultId), (old) =>
          appendDeltaToMessage(old, event)
        )
      }
      buffer.delete(traceId)
    }
  }, [vaultId, queryClient])
}

export { applyEventToMessage }
