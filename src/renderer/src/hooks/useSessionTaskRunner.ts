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
import { useAgentRunner } from './useAgentRunner'
import { useSessionTaskStore } from '@/store'
import {
  useCreateSessionTaskMutation,
  useSubmitSessionTaskMutation,
  useCancelSessionTaskMutation,
  useInvalidateSessionTasks
} from '@/features/workspace/api/sessionTasksQuery'
import type {
  SessionTask,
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

  const createMutation = useCreateSessionTaskMutation(vaultId)
  const submitMutation = useSubmitSessionTaskMutation(vaultId)
  const cancelMutation = useCancelSessionTaskMutation(vaultId)
  const invalidateTasks = useInvalidateSessionTasks(vaultId)

  const store = useSessionTaskStore

  // Track active subscriptions for cleanup
  const unsubscribeRef = useRef<(() => void) | null>(null)

  /**
   * Run a new session task from scratch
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

      let taskId: string | undefined

      try {
        // 1. Create task
        const task = await createMutation.mutateAsync({
          title,
          source,
          queuePolicy: 'direct' // Execute immediately
        })
        taskId = task.id

        // 2. Build runner snapshot
        const runnerSnapshot: RunnerSnapshot = {
          runnerId: runner ?? 'claude-code',
          provider,
          model
        }

        // 3. Build input
        const input: SessionTurnInput = {
          content
        }

        // 4. Submit task (creates run + turn)
        const { turn } = await submitMutation.mutateAsync({
          sessionTaskId: taskId,
          input,
          runnerSnapshot
        })

        // 5. Start streaming state
        store.getState().ensure(vaultId)
        store.getState().startStreaming(vaultId, turn.id, turn.traceId, taskId)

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

          // Map WebUI event to SessionTask event format
          const sessionEvent = mapWebUIEventToSessionEvent(event, turn.sessionRunId, turn.id)
          if (!sessionEvent) return

          // Apply to store
          store.getState().applyRunnerEvent(vaultId, sessionEvent)

          // Get current output
          const currentOutput = store.getState().vaults[vaultId]?.streamingOutput ?? { content: '' }

          // Callback
          onEvent?.(sessionEvent, currentOutput)

          // Handle completion
          if (event.type === 'exit' || event.type === 'error') {
            store.getState().stopStreaming(vaultId)
            unsubscribeRef.current?.()
            unsubscribeRef.current = null

            if (event.type === 'error') {
              onError?.(new Error(event.message ?? 'Unknown error'), taskId)
            } else {
              onComplete?.(taskId!)
            }

            // Invalidate to sync with backend
            invalidateTasks()
          }
        })

        // 8. Start the run
        onStreamStart?.(taskId, turn.id, turn.traceId)
        await runnerRun(fullRunnerOptions)

        return {
          task: { ...task, status: 'running' },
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
    [vaultId, createMutation, submitMutation, runnerRun, runnerSubscribe, invalidateTasks, store]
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
 * Returns null for events we don't need to handle
 */
function mapWebUIEventToSessionEvent(
  event: WebUIRunnerEvent,
  sessionRunId: string,
  sessionTurnId: string
): SessionRunnerEvent | null {
  const base = {
    id: crypto.randomUUID(),
    sessionRunId,
    sessionTurnId,
    createdAt: Date.now()
  }

  switch (event.type) {
    case 'text':
      return {
        ...base,
        type: 'text_delta',
        delta: event.text ?? ''
      }

    case 'log':
      return {
        ...base,
        type: 'text_delta',
        delta: event.data ?? ''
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
        code: 'RUNNER_ERROR',
        message: event.message ?? 'Unknown error'
      }

    case 'claude_message':
      // Claude messages with content are treated as text deltas
      if (event.content) {
        return {
          ...base,
          type: 'text_delta',
          delta: event.content
        }
      }
      return null

    case 'start':
    case 'exit':
    case 'trace':
      // These events don't produce output content
      return null

    default:
      return null
  }
}
