/**
 * SessionTask Query Hooks
 *
 * TanStack Query hooks for SessionTask server state management.
 * This is the Source of Truth for session task data from the backend.
 *
 * UI state (activeTaskId, streaming) is managed in sessionTaskStore.ts
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { orpc } from '@/lib/orpcQuery'
import type {
  SessionTask,
  SessionRun,
  SessionTurn,
  SessionTaskSource,
  SessionTurnInput,
  SessionTurnOutput,
  RunnerSnapshot
} from '@shared/schemas/session'

// ============================================================================
// Query Keys
// ============================================================================

export const sessionTaskKeys = {
  all: (vaultId: string) => ['sessionTasks', vaultId] as const,
  detail: (taskId: string) => ['sessionTasks', 'detail', taskId] as const,
  withRuns: (taskId: string) => ['sessionTasks', 'detail', taskId, 'runs'] as const,
  withTurns: (taskId: string) => ['sessionTasks', 'detail', taskId, 'turns'] as const
}

// ============================================================================
// API Access
// ============================================================================

type SessionTasksAPI = {
  list: {
    call: (input: {
      vaultId: string
      includeArchived?: boolean
      status?: string
    }) => Promise<SessionTask[]>
  }
  get: {
    call: (input: {
      sessionTaskId: string
      includeRuns?: boolean
      includeTurns?: boolean
    }) => Promise<SessionTask | null>
  }
  create: { call: (input: CreateTaskInput) => Promise<SessionTask> }
  submit: {
    call: (
      input: SubmitTaskInput
    ) => Promise<{ task: SessionTask; run: SessionRun; turn: SessionTurn }>
  }
  cancel: { call: (input: { sessionTaskId: string }) => Promise<{ ok: boolean }> }
  archive: { call: (input: { sessionTaskId: string }) => Promise<{ ok: boolean }> }
  delete: { call: (input: { sessionTaskId: string }) => Promise<{ ok: boolean }> }
  updateTurnOutput: {
    call: (input: { sessionTurnId: string; output: SessionTurnOutput }) => Promise<{ ok: boolean }>
  }
}

interface CreateTaskInput {
  title: string
  source: SessionTaskSource
  sourceRef?: string
  vaultId: string
  workingDir?: string
  defaultAgentId?: string
  defaultRunnerId?: string
  queuePolicy?: 'queue' | 'direct'
}

interface SubmitTaskInput {
  sessionTaskId: string
  input: SessionTurnInput
  runnerSnapshot: RunnerSnapshot
}

function getSessionTasksApi(): SessionTasksAPI | null {
  const api = (orpc as { sessionTasks?: SessionTasksAPI }).sessionTasks
  return api ?? null
}

// ============================================================================
// Query Hooks
// ============================================================================

/**
 * Fetch list of session tasks for a vault
 */
export function useSessionTasksQuery(
  vaultId: string | null,
  options?: { includeArchived?: boolean }
) {
  return useQuery({
    queryKey: sessionTaskKeys.all(vaultId ?? ''),
    queryFn: async (): Promise<SessionTask[]> => {
      const api = getSessionTasksApi()
      if (!api || !vaultId) return []
      return api.list.call({ vaultId, includeArchived: options?.includeArchived })
    },
    enabled: !!vaultId,
    staleTime: 30_000
  })
}

/**
 * Fetch a single session task with optional runs and turns
 */
export function useSessionTaskQuery(
  taskId: string | null,
  options?: { includeRuns?: boolean; includeTurns?: boolean }
) {
  return useQuery({
    queryKey: options?.includeTurns
      ? sessionTaskKeys.withTurns(taskId ?? '')
      : options?.includeRuns
        ? sessionTaskKeys.withRuns(taskId ?? '')
        : sessionTaskKeys.detail(taskId ?? ''),
    queryFn: async (): Promise<SessionTask | null> => {
      const api = getSessionTasksApi()
      if (!api || !taskId) return null
      return api.get.call({
        sessionTaskId: taskId,
        includeRuns: options?.includeRuns,
        includeTurns: options?.includeTurns
      })
    },
    enabled: !!taskId,
    staleTime: 10_000
  })
}

// ============================================================================
// Mutation Hooks
// ============================================================================

/**
 * Create a new session task (draft status)
 */
export function useCreateSessionTaskMutation(vaultId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: Omit<CreateTaskInput, 'vaultId'>) => {
      const api = getSessionTasksApi()
      if (!api) throw new Error('SessionTasks API unavailable')
      return api.create.call({ ...input, vaultId })
    },
    onSuccess: (newTask) => {
      queryClient.setQueryData<SessionTask[]>(sessionTaskKeys.all(vaultId), (old) => [
        ...(old ?? []),
        newTask
      ])
    }
  })
}

/**
 * Submit a session task for execution
 */
export function useSubmitSessionTaskMutation(vaultId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: SubmitTaskInput) => {
      const api = getSessionTasksApi()
      if (!api) throw new Error('SessionTasks API unavailable')
      return api.submit.call(input)
    },
    onSuccess: (result) => {
      // Update task in list with new status
      queryClient.setQueryData<SessionTask[]>(sessionTaskKeys.all(vaultId), (old) =>
        old?.map((t) => (t.id === result.task.id ? result.task : t))
      )

      // Get existing task data to preserve previous runs/turns
      const existingTask = queryClient.getQueryData<SessionTask>(
        sessionTaskKeys.withTurns(result.task.id)
      )

      // Append new run and turn to existing ones instead of replacing
      const existingRuns = existingTask?.runs ?? []
      const existingTurns = existingTask?.turns ?? []

      const taskWithTurns = {
        ...result.task,
        runs: [...existingRuns, result.run],
        turns: [...existingTurns, result.turn]
      }
      queryClient.setQueryData(sessionTaskKeys.detail(result.task.id), taskWithTurns)
      queryClient.setQueryData(sessionTaskKeys.withRuns(result.task.id), taskWithTurns)
      queryClient.setQueryData(sessionTaskKeys.withTurns(result.task.id), taskWithTurns)
    }
  })
}

/**
 * Cancel a running session task
 */
export function useCancelSessionTaskMutation(vaultId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (sessionTaskId: string) => {
      const api = getSessionTasksApi()
      if (!api) throw new Error('SessionTasks API unavailable')
      await api.cancel.call({ sessionTaskId })
      return sessionTaskId
    },
    onSuccess: (taskId) => {
      // Optimistically update status
      queryClient.setQueryData<SessionTask[]>(sessionTaskKeys.all(vaultId), (old) =>
        old?.map((t) => (t.id === taskId ? { ...t, status: 'cancelled' as const } : t))
      )
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: sessionTaskKeys.all(vaultId) })
    }
  })
}

/**
 * Archive a session task
 */
export function useArchiveSessionTaskMutation(vaultId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (sessionTaskId: string) => {
      const api = getSessionTasksApi()
      if (!api) throw new Error('SessionTasks API unavailable')
      await api.archive.call({ sessionTaskId })
      return sessionTaskId
    },
    onMutate: async (taskId) => {
      await queryClient.cancelQueries({ queryKey: sessionTaskKeys.all(vaultId) })
      const previous = queryClient.getQueryData<SessionTask[]>(sessionTaskKeys.all(vaultId))
      queryClient.setQueryData<SessionTask[]>(sessionTaskKeys.all(vaultId), (old) =>
        old?.map((t) => (t.id === taskId ? { ...t, archived: true } : t))
      )
      return { previous }
    },
    onError: (_, __, context) => {
      if (context?.previous) {
        queryClient.setQueryData(sessionTaskKeys.all(vaultId), context.previous)
      }
    }
  })
}

/**
 * Delete a session task
 */
export function useDeleteSessionTaskMutation(vaultId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (sessionTaskId: string) => {
      const api = getSessionTasksApi()
      if (!api) throw new Error('SessionTasks API unavailable')
      await api.delete.call({ sessionTaskId })
      return sessionTaskId
    },
    onMutate: async (taskId) => {
      await queryClient.cancelQueries({ queryKey: sessionTaskKeys.all(vaultId) })
      const previous = queryClient.getQueryData<SessionTask[]>(sessionTaskKeys.all(vaultId))
      queryClient.setQueryData<SessionTask[]>(sessionTaskKeys.all(vaultId), (old) =>
        old?.filter((t) => t.id !== taskId)
      )
      return { previous }
    },
    onError: (_, __, context) => {
      if (context?.previous) {
        queryClient.setQueryData(sessionTaskKeys.all(vaultId), context.previous)
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: sessionTaskKeys.all(vaultId) })
    }
  })
}

/**
 * Invalidate session tasks cache
 * Use after streaming completion or external updates
 */
export function useInvalidateSessionTasks(vaultId: string) {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: sessionTaskKeys.all(vaultId) })
}

/**
 * Invalidate a specific task's detail cache
 */
export function useInvalidateSessionTaskDetail(taskId: string) {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: sessionTaskKeys.detail(taskId) })
}

/**
 * Update turn output (persist streaming content to database)
 */
export function useUpdateTurnOutputMutation() {
  return useMutation({
    mutationFn: async (input: { sessionTurnId: string; output: SessionTurnOutput }) => {
      const api = getSessionTasksApi()
      if (!api) throw new Error('SessionTasks API unavailable')
      return api.updateTurnOutput.call(input)
    }
  })
}
