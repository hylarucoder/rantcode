/**
 * useSessionTaskRunner - Hook for executing SessionTasks with runner integration
 *
 * Bridges the SessionTask store/query layer with the runner execution layer.
 * Handles:
 * - Creating and submitting SessionTasks
 * - Managing streaming state in sessionTaskStore
 * - Applying RunnerEvents to turn output
 * - Updating task/run/turn status
 */

import { useCallback, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useAgentRunner } from './useAgentRunner'
import { useSessionTaskStore } from '@/store'
import {
  useCreateSessionTaskMutation,
  useSubmitSessionTaskMutation,
  useCancelSessionTaskMutation,
  useInvalidateSessionTasks,
  useUpdateTurnOutputMutation,
  sessionTaskKeys
} from '@/features/workspace/api/sessionTasksQuery'
import type {
  SessionTask,
  SessionTurn,
  SessionTurnInput,
  RunnerSnapshot,
  SessionTurnOutput
} from '@shared/schemas/session'
import type { RunnerEvent as WebUIRunnerEvent, RunnerRunOptions } from '@shared/types/webui'
import type { RunnerEvent as SessionRunnerEvent } from '@shared/schemas/session'

// ============================================================================
// Types
// ============================================================================

export interface SessionTaskRunOptions {
  /** Vault ID */
  vaultId: string
  /** Existing task ID to append a turn */
  sessionTaskId?: string
  /** Task title */
  title: string
  /** Source of the task */
  source: 'manual' | 'playbook' | 'skill' | 'command' | 'automation'
  /** User input content */
  content: string
  /** Runner configuration */
  runner: RunnerRunOptions['runner']
  /** Model to use */
  model: string
  /** Provider name */
  provider: string
  /** Additional runner options */
  runnerOptions?: Partial<Omit<RunnerRunOptions, 'prompt' | 'runner'>>
  /** Callback when streaming starts */
  onStreamStart?: (taskId: string, turnId: string, traceId: string) => void
  /** Callback on each runner event */
  onEvent?: (event: SessionRunnerEvent, output: SessionTurnOutput) => void
  /** Callback when streaming completes */
  onComplete?: (taskId: string) => void
  /** Callback on error */
  onError?: (error: Error, taskId?: string) => void
}

export interface SessionTaskRunResult {
  task: SessionTask
  traceId: string
}

// ============================================================================
// Hook Implementation
// ============================================================================

export function useSessionTaskRunner(vaultId: string) {
  const { run: runnerRun, subscribe: runnerSubscribe, cancel: runnerCancel } = useAgentRunner()
  const queryClient = useQueryClient()

  const createMutation = useCreateSessionTaskMutation(vaultId)
  const submitMutation = useSubmitSessionTaskMutation(vaultId)
  const cancelMutation = useCancelSessionTaskMutation(vaultId)
  const updateTurnOutputMutation = useUpdateTurnOutputMutation()
  const invalidateTasks = useInvalidateSessionTasks(vaultId)

  const store = useSessionTaskStore

  // Track active subscriptions for cleanup
  const unsubscribeRef = useRef<(() => void) | null>(null)

  const updateTurnCache = useCallback(
    (taskId: string, turnId: string, updater: (turn: SessionTurn) => SessionTurn) => {
      const patch = (task: SessionTask | null | undefined): SessionTask | null | undefined => {
        if (!task || !task.turns) return task
        const nextTurns = task.turns.map((turn) => (turn.id === turnId ? updater(turn) : turn))
        return nextTurns === task.turns ? task : { ...task, turns: nextTurns }
      }

      queryClient.setQueryData(sessionTaskKeys.detail(taskId), patch)
      queryClient.setQueryData(sessionTaskKeys.withRuns(taskId), patch)
      queryClient.setQueryData(sessionTaskKeys.withTurns(taskId), patch)
    },
    [queryClient]
  )

  /**
   * Run a session task (new or existing)
   */
  const runTask = useCallback(
    async (options: SessionTaskRunOptions): Promise<SessionTaskRunResult> => {
      const {
        title,
        source,
        content,
        runner,
        model,
        provider,
        runnerOptions,
        onStreamStart,
        onEvent,
        onComplete,
        onError
      } = options

      let taskId = options.sessionTaskId

      try {
        // 1. Create task
        if (!taskId) {
          const task = await createMutation.mutateAsync({
            title,
            source,
            queuePolicy: 'direct' // Execute immediately
          })
          taskId = task.id
        }

        // 2. Build runner snapshot
        const runnerSnapshot: RunnerSnapshot = {
          runnerId: runner ?? 'opencode',
          provider,
          model
        }

        // 3. Build input
        const input: SessionTurnInput = {
          content
        }

        // 4. Submit task (creates run + turn)
        const { task: submittedTask, turn } = await submitMutation.mutateAsync({
          sessionTaskId: taskId!,
          input,
          runnerSnapshot
        })

        // 5. Start streaming state
        store.getState().ensure(vaultId)
        store.getState().startStreaming(vaultId, turn.id, turn.traceId, taskId!)
        updateTurnCache(taskId!, turn.id, (current) => ({
          ...current,
          status: 'running',
          startedAt: current.startedAt ?? Date.now()
        }))

        // 6. Build runner options
        const fullRunnerOptions: RunnerRunOptions = {
          runner,
          prompt: content,
          vaultId,
          traceId: turn.traceId,
          ...runnerOptions
        }

        // 7. Subscribe to events
        unsubscribeRef.current = runnerSubscribe((event: WebUIRunnerEvent) => {
          // Filter to this specific trace
          if (event.traceId !== turn.traceId) return

          // DEBUG: Log raw event
          console.log('[SessionTaskRunner] Raw event:', event.type, event)

          // Map WebUI event to SessionTask event format
          const sessionEventOrEvents = mapWebUIEventToSessionEvent(event, turn.sessionRunId, turn.id)

          if (!sessionEventOrEvents) return

          // Normalize to array for uniform processing
          const sessionEvents = Array.isArray(sessionEventOrEvents) ? sessionEventOrEvents : [sessionEventOrEvents]

          // DEBUG: Log mapped events
          console.log('[SessionTaskRunner] Mapped events:', sessionEvents.map(e => e.type), sessionEvents)

          // Process each event
          for (const sessionEvent of sessionEvents) {
            // Apply to store
            store.getState().applyRunnerEvent(vaultId, sessionEvent)

            // Get current output
            const currentOutput = store.getState().vaults[vaultId]?.streamingOutput ?? { content: '' }

            // DEBUG: Log current output
            console.log('[SessionTaskRunner] Current output:', currentOutput.content.slice(-100))

            // Callback
            onEvent?.(sessionEvent, currentOutput)
          }

          // Handle completion
          if (event.type === 'exit' || event.type === 'error') {
            // Persist streaming output to database BEFORE clearing
            const finalOutput = store.getState().vaults[vaultId]?.streamingOutput
            const finalContent = finalOutput?.content ?? ''
            updateTurnCache(taskId!, turn.id, (current) => ({
              ...current,
              status: event.type === 'error' ? 'error' : 'success',
              finishedAt: Date.now(),
              output: {
                ...current.output,
                content: finalContent || current.output.content,
                toolCalls: finalOutput?.toolCalls ?? current.output.toolCalls,
                artifacts: finalOutput?.artifacts ?? current.output.artifacts
              }
            }))

            // Create a promise for persistence if we have output to save
            let persistPromise: Promise<void> = Promise.resolve()
            if (finalOutput && turn.id) {
              // Wait for persistence to complete before invalidating
              persistPromise = updateTurnOutputMutation.mutateAsync({
                sessionTurnId: turn.id,
                output: {
                  content: finalOutput.content || '',
                  toolCalls: finalOutput.toolCalls,
                  artifacts: finalOutput.artifacts
                }
              }).then(() => {}).catch((err) => {
                console.error('[SessionTaskRunner] Failed to persist turn output:', err)
              })
            }

            store.getState().stopStreaming(vaultId)
            unsubscribeRef.current?.()
            unsubscribeRef.current = null

            if (event.type === 'error') {
              onError?.(new Error(event.message ?? 'Unknown error'), taskId)
            } else {
              onComplete?.(taskId!)
            }

            // Wait for persistence, then invalidate to sync with backend
            persistPromise.then(() => {
              invalidateTasks()
            })
          }
        })

        // 8. Start the run
        onStreamStart?.(taskId!, turn.id, turn.traceId)
        await runnerRun(fullRunnerOptions)

        return {
          task: { ...submittedTask, status: 'running' },
          traceId: turn.traceId
        }
      } catch (error) {
        // Cleanup
        store.getState().stopStreaming(vaultId)
        unsubscribeRef.current?.()
        unsubscribeRef.current = null

        onError?.(error as Error, taskId)
        throw error
      }
    },
    [
      vaultId,
      createMutation,
      submitMutation,
      runnerRun,
      runnerSubscribe,
      invalidateTasks,
      store,
      updateTurnCache
    ]
  )

  /**
   * Cancel a running task
   */
  const cancelTask = useCallback(
    async (taskId: string, traceId: string) => {
      // Stop streaming
      store.getState().stopStreaming(vaultId)

      // Unsubscribe from events
      unsubscribeRef.current?.()
      unsubscribeRef.current = null

      // Cancel runner
      await runnerCancel(traceId)

      // Update task status
      await cancelMutation.mutateAsync(taskId)

      // Invalidate
      invalidateTasks()
    },
    [vaultId, runnerCancel, cancelMutation, invalidateTasks, store]
  )

  return {
    runTask,
    cancelTask,
    isSubmitting: createMutation.isPending || submitMutation.isPending
  }
}

// ============================================================================
// Helpers
// ============================================================================

/**
 * Map WebUI RunnerEvent to SessionTask RunnerEvent format
 * Returns null or an array of events for events we need to handle
 *
 * RunnerEvent 已在 main 侧完成标准化，这里只做 session 绑定与转译。
 */
function mapWebUIEventToSessionEvent(
  event: WebUIRunnerEvent,
  sessionRunId: string,
  sessionTurnId: string
): SessionRunnerEvent | SessionRunnerEvent[] | null {
  const base = {
    id: crypto.randomUUID(),
    sessionRunId,
    sessionTurnId,
    createdAt: Date.now()
  }

  switch (event.type) {
    case 'text_delta':
      return {
        ...base,
        type: 'text_delta',
        delta: event.delta
      }

    case 'text_replace':
      return {
        ...base,
        type: 'text_replace',
        text: event.text
      }

    case 'context':
      return {
        ...base,
        type: 'context',
        contextId: event.contextId ?? ''
      }

    case 'error':
      return {
        ...base,
        type: 'error',
        code: event.code,
        message: event.message
      }

    case 'tool_call':
      return {
        ...base,
        type: 'tool_call',
        id: crypto.randomUUID(),
        toolName: event.toolName,
        input: event.input,
        output: event.output
      }

    case 'artifact':
      return {
        ...base,
        type: 'artifact',
        id: crypto.randomUUID(),
        path: event.path,
        kind: event.kind,
        preview: event.preview
      }

    case 'log':
    case 'start':
    case 'exit':
    case 'trace':
      // These events don't produce displayable content
      return null

    default:
      return null
  }
}
