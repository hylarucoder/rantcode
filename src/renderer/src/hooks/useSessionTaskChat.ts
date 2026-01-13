/**
 * useSessionTaskChat - Chat UI hook using SessionTask architecture
 *
 * Hybrid hook that composes:
 * - TanStack Query for SessionTask data (Source of Truth)
 * - Zustand for UI state (activeTaskId, streaming)
 * - useSessionTaskRunner for execution
 *
 * Provides similar API to useVaultChat for gradual migration.
 */

import { useEffect, useRef, useCallback } from 'react'
import { useActiveVaultIdOptional } from '@/hooks/useActiveVault'
import {
  useSessionTasksQuery,
  useSessionTaskQuery,
  useArchiveSessionTaskMutation,
  useDeleteSessionTaskMutation
} from '@/features/workspace/api/sessionTasksQuery'
import {
  useSessionTaskStore,
  EMPTY_SESSION_TASK_STATE
} from '@/store'
import { useSessionTaskRunner } from './useSessionTaskRunner'
import type {
  SessionTask,
  SessionTurnOutput,
  RunnerEvent
} from '@shared/schemas/session'

// Stable empty arrays
export const EMPTY_SESSION_TASKS: SessionTask[] = []

/**
 * SessionTask chat hook - Hybrid Mode
 *
 * @param vaultIdOverride - Optional vault ID override (for Quick Assistant)
 */
export function useSessionTaskChat(vaultIdOverride?: string) {
  const activeVaultId = useActiveVaultIdOptional()
  const vaultId = vaultIdOverride ?? activeVaultId

  if (!vaultId) {
    throw new Error('useSessionTaskChat requires vaultId via parameter or VaultProvider')
  }

  // === Query Layer ===
  const tasksQuery = useSessionTasksQuery(vaultId)
  const tasks = tasksQuery.data ?? EMPTY_SESSION_TASKS
  const loaded = !tasksQuery.isLoading

  // === UI State from Zustand ===
  const store = useSessionTaskStore
  const uiState = store((s) => s.vaults[vaultId] ?? EMPTY_SESSION_TASK_STATE)
  const activeTaskId = uiState.activeSessionTaskId ?? null

  const setActiveTaskId = useCallback(
    (taskId: string | null) => {
      store.getState().setActiveSessionTaskId(vaultId, taskId)
    },
    [vaultId, store]
  )

  const autoSelectedRef = useRef(false)
  useEffect(() => {
    autoSelectedRef.current = false
  }, [vaultId])

  useEffect(() => {
    if (autoSelectedRef.current || activeTaskId !== null || tasks.length === 0) return
    setActiveTaskId(tasks[0].id)
    autoSelectedRef.current = true
  }, [activeTaskId, tasks, setActiveTaskId])

  // Ensure UI state exists
  const ensuredRef = useRef(false)
  useEffect(() => {
    if (!ensuredRef.current) {
      store.getState().ensure(vaultId)
      ensuredRef.current = true
    }
  }, [vaultId, store])

  // === Active Task Detail ===
  const activeTaskQuery = useSessionTaskQuery(activeTaskId, {
    includeRuns: true,
    includeTurns: true
  })
  const activeTask = activeTaskQuery.data ?? null

  // === Runner ===
  const runner = useSessionTaskRunner(vaultId)

  // === Mutations ===
  const archiveMutation = useArchiveSessionTaskMutation(vaultId)
  const deleteMutation = useDeleteSessionTaskMutation(vaultId)

  // === Actions ===

  const createAndRunTask = useCallback(
    async (options: {
      title: string
      content: string
      runner: 'codex' | 'opencode' | 'opencode-glm' | 'opencode-kimi' | 'opencode-minimax' | 'kimi-cli'
      model: string
      provider: string
      source?: 'manual' | 'playbook' | 'skill' | 'command' | 'automation'
      sessionTaskId?: string
      onEvent?: (event: RunnerEvent, output: SessionTurnOutput) => void
      onComplete?: (taskId: string) => void
      onError?: (error: Error) => void
    }) => {
      const result = await runner.runTask({
        vaultId,
        sessionTaskId: options.sessionTaskId ?? activeTaskId ?? undefined,
        title: options.title,
        source: options.source ?? 'manual',
        content: options.content,
        runner: options.runner,
        model: options.model,
        provider: options.provider,
        onStreamStart: (taskId) => {
          setActiveTaskId(taskId)
        },
        onEvent: options.onEvent,
        onComplete: options.onComplete,
        onError: options.onError
      })

      return result
    },
    [vaultId, runner, activeTaskId, setActiveTaskId]
  )

  const cancelTask = useCallback(
    async (taskId: string, traceId: string) => {
      await runner.cancelTask(taskId, traceId)
    },
    [runner]
  )

  const archiveTask = useCallback(
    async (taskId: string) => {
      await archiveMutation.mutateAsync(taskId)
      // If archived task was active, switch to first
      if (activeTaskId === taskId) {
        const remaining = tasks.filter((t) => t.id !== taskId && !t.archived)
        setActiveTaskId(remaining[0]?.id ?? null)
      }
    },
    [archiveMutation, activeTaskId, tasks, setActiveTaskId]
  )

  const deleteTask = useCallback(
    async (taskId: string) => {
      await deleteMutation.mutateAsync(taskId)
      // Clear trace index
      store.getState().clearTraceIndex(vaultId, taskId)
      // Switch to first
      if (activeTaskId === taskId) {
        const remaining = tasks.filter((t) => t.id !== taskId)
        setActiveTaskId(remaining[0]?.id ?? null)
      }
    },
    [deleteMutation, vaultId, activeTaskId, tasks, setActiveTaskId, store]
  )

  const reload = useCallback(() => {
    tasksQuery.refetch()
    if (activeTaskId) {
      activeTaskQuery.refetch()
    }
  }, [tasksQuery, activeTaskQuery, activeTaskId])

  // === Computed ===

  // Get turns for active task
  const activeTurns = activeTask?.turns ?? []

  // Check if currently running
  const isRunning = activeTask?.status === 'running'

  // Get current streaming output
  const streamingTurnId = uiState.streamingTurnId
  const streamingOutput = uiState.streamingOutput

  return {
    // Data
    tasks,
    activeTaskId,
    activeTask,
    activeTurns,
    loaded,

    // Streaming state
    streamingTurnId,
    streamingOutput,
    isRunning,

    // Actions
    setActiveTaskId,
    createAndRunTask,
    cancelTask,
    archiveTask,
    deleteTask,
    reload,

    // Runner access
    runner
  }
}
