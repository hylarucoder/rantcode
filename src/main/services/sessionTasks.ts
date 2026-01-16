/**
 * SessionTask Manager Service
 *
 * High-level service for managing SessionTask lifecycle.
 * Coordinates between repository, queue, and runners.
 *
 * Entity Relationships:
 * - Task → Run: 1:N (each submit creates a new Run)
 * - Run → Turn: 1:1 (currently, each Run has exactly one Turn)
 * - Task → Turn: 1:N (turns are indexed at Task level)
 *
 * Note: The 1:1 Run-Turn relationship is a simplification from the original
 * multi-turn design. If multi-turn per Run is needed in the future,
 * the Turn creation logic in submitTask should be refactored.
 */

import {
  createSessionTask as repoCreateSessionTask,
  createSessionRun as repoCreateSessionRun,
  createSessionTurn as repoCreateSessionTurn,
  updateSessionTask as repoUpdateSessionTask,
  updateSessionRun as repoUpdateSessionRun,
  updateSessionTurn as repoUpdateSessionTurn,
  getSessionTask as repoGetSessionTask,
  getSessionTurns
} from '../db/repositories/sessionTasksRepo'
import {
  createSessionTask as factoryCreateSessionTask,
  createSessionRun as factoryCreateSessionRun,
  createSessionTurn as factoryCreateSessionTurn,
  type SessionTask,
  type SessionRun,
  type SessionTurn,
  type SessionTaskSource,
  type SessionTurnInput,
  type RunnerSnapshot,
  type RunnerEvent
} from '@shared/schemas/session'
import { loggerService } from './logger'

const log = loggerService.child('sessionTask')

// ============================================================================
// Types
// ============================================================================

export interface CreateSessionTaskOptions {
  title: string
  source: SessionTaskSource
  sourceRef?: string
  vaultId: string
  workingDir?: string
  defaultAgentId?: string
  defaultRunnerId?: string
  queuePolicy?: 'queue' | 'direct'
}

export interface SubmitSessionTaskOptions {
  sessionTaskId: string
  input: SessionTurnInput
  runnerSnapshot: RunnerSnapshot
}

async function updateTask(
  sessionTaskId: string,
  patch: Partial<SessionTask>,
  logEvent: string,
  logFields: Record<string, unknown> = {}
): Promise<void> {
  await repoUpdateSessionTask(sessionTaskId, patch)
  log.info(logEvent, { taskId: sessionTaskId, ...logFields })
}

async function updateRun(
  sessionRunId: string,
  patch: Partial<SessionRun>,
  logEvent: string,
  logFields: Record<string, unknown> = {}
): Promise<void> {
  await repoUpdateSessionRun(sessionRunId, patch)
  log.info(logEvent, { runId: sessionRunId, ...logFields })
}

async function updateTurn(
  sessionTurnId: string,
  patch: Partial<SessionTurn>,
  logEvent: string,
  logFields: Record<string, unknown> = {}
): Promise<void> {
  await repoUpdateSessionTurn(sessionTurnId, patch)
  log.info(logEvent, { turnId: sessionTurnId, ...logFields })
}

// ============================================================================
// SessionTask Manager
// ============================================================================

/**
 * Create a new session task (draft status)
 */
export async function createTask(options: CreateSessionTaskOptions): Promise<SessionTask> {
  const task = factoryCreateSessionTask({
    title: options.title,
    source: options.source,
    sourceRef: options.sourceRef,
    workspace: {
      vaultId: options.vaultId,
      workingDir: options.workingDir
    },
    defaultAgentId: options.defaultAgentId,
    defaultRunnerId: options.defaultRunnerId,
    queuePolicy: options.queuePolicy ?? 'queue'
  })

  const savedTask = await repoCreateSessionTask(task)
  log.info('task-created', { taskId: savedTask.id, source: options.source })
  return savedTask
}

/**
 * Submit a task for execution
 * Creates initial run and turn, transitions status to queued
 */
export async function submitTask(options: SubmitSessionTaskOptions): Promise<{
  task: SessionTask
  run: SessionRun
  turn: SessionTurn
}> {
  const { sessionTaskId, input, runnerSnapshot } = options

  const existingTurns = await getSessionTurns(sessionTaskId)
  const nextIndex = existingTurns.length

  // Create run
  const run = factoryCreateSessionRun({
    sessionTaskId,
    runnerSnapshot
  })
  await repoCreateSessionRun(run)

  // Create turn
  const turn = factoryCreateSessionTurn({
    sessionTaskId,
    sessionRunId: run.id,
    index: nextIndex,
    input
  })
  await repoCreateSessionTurn(turn)

  // Update task status
  await repoUpdateSessionTask(sessionTaskId, {
    status: 'queued',
    enqueuedAt: Date.now()
  })

  const task = await repoGetSessionTask(sessionTaskId, { includeRuns: true, includeTurns: true })
  if (!task) throw new Error(`Task not found: ${sessionTaskId}`)

  log.info('task-submitted', { taskId: sessionTaskId, runId: run.id, turnId: turn.id })
  return { task, run, turn }
}

/**
 * Start execution of a task
 */
export async function startTask(sessionTaskId: string): Promise<void> {
  await updateTask(
    sessionTaskId,
    {
      status: 'running',
      startedAt: Date.now()
    },
    'task-started'
  )
}

/**
 * Start execution of a run
 */
export async function startRun(sessionRunId: string): Promise<void> {
  await updateRun(
    sessionRunId,
    {
      status: 'running',
      startedAt: Date.now()
    },
    'run-started'
  )
}

/**
 * Start execution of a turn
 */
export async function startTurn(sessionTurnId: string): Promise<void> {
  await updateTurn(
    sessionTurnId,
    {
      status: 'running',
      startedAt: Date.now()
    },
    'turn-started'
  )
}

/**
 * Complete a turn successfully
 */
export async function completeTurn(
  sessionTurnId: string,
  output: SessionTurn['output']
): Promise<void> {
  await updateTurn(
    sessionTurnId,
    {
      status: 'success',
      finishedAt: Date.now(),
      output
    },
    'turn-completed'
  )
}

/**
 * Fail a turn with error
 */
export async function failTurn(
  sessionTurnId: string,
  error: { code: string; message: string }
): Promise<void> {
  await updateTurn(
    sessionTurnId,
    {
      status: 'error',
      finishedAt: Date.now(),
      error
    },
    'turn-failed',
    { error }
  )
}

/**
 * Complete a run
 */
export async function completeRun(sessionRunId: string, contextId?: string): Promise<void> {
  await updateRun(
    sessionRunId,
    {
      status: 'success',
      finishedAt: Date.now(),
      contextId
    },
    'run-completed'
  )
}

/**
 * Fail a run
 */
export async function failRun(sessionRunId: string): Promise<void> {
  await updateRun(
    sessionRunId,
    {
      status: 'error',
      finishedAt: Date.now()
    },
    'run-failed'
  )
}

/**
 * Complete a task successfully
 */
export async function completeTask(sessionTaskId: string): Promise<void> {
  await updateTask(
    sessionTaskId,
    {
      status: 'success',
      finishedAt: Date.now()
    },
    'task-completed'
  )
}

/**
 * Fail a task
 */
export async function failTask(sessionTaskId: string): Promise<void> {
  await updateTask(
    sessionTaskId,
    {
      status: 'error',
      finishedAt: Date.now()
    },
    'task-failed'
  )
}

/**
 * Cancel a task
 */
export async function cancelTask(sessionTaskId: string): Promise<void> {
  await updateTask(
    sessionTaskId,
    {
      status: 'cancelled',
      finishedAt: Date.now()
    },
    'task-cancelled'
  )
}

/**
 * Archive a task
 */
export async function archiveTask(sessionTaskId: string): Promise<void> {
  await updateTask(
    sessionTaskId,
    {
      archived: true
    },
    'task-archived'
  )
}

/**
 * Apply a runner event to update turn output incrementally
 */
export async function applyRunnerEvent(
  sessionTurnId: string,
  event: RunnerEvent,
  currentOutput: SessionTurn['output']
): Promise<SessionTurn['output']> {
  let updatedOutput = { ...currentOutput }

  switch (event.type) {
    case 'text_delta':
      updatedOutput.content = (updatedOutput.content || '') + event.delta
      break

    case 'text_replace':
      updatedOutput.content = event.text
      break

    case 'thinking_delta':
      updatedOutput.thinking = (updatedOutput.thinking || '') + event.delta
      break

    case 'thinking_replace':
      updatedOutput.thinking = event.text
      break

    case 'tool_call':
      updatedOutput.toolCalls = updatedOutput.toolCalls || []
      updatedOutput.toolCalls.push({
        id: event.id,
        toolName: event.toolName,
        input: event.input,
        output: event.output
      })
      break

    case 'artifact':
      updatedOutput.artifacts = updatedOutput.artifacts || []
      updatedOutput.artifacts.push({
        id: event.id,
        kind: event.kind,
        path: event.path,
        preview: event.preview
      })
      break

    case 'context':
      // Context events are handled at run level, not turn
      break

    case 'error':
      // Errors will be handled via failTurn
      break
  }

  // Persist updated output
  await repoUpdateSessionTurn(sessionTurnId, { output: updatedOutput })

  return updatedOutput
}

// ============================================================================
// Query Operations
// ============================================================================

export { listSessionTasks } from '../db/repositories/sessionTasksRepo'
export { getSessionTask } from '../db/repositories/sessionTasksRepo'
export { getSessionRuns } from '../db/repositories/sessionTasksRepo'
export { getSessionTurns } from '../db/repositories/sessionTasksRepo'
export { deleteSessionTask } from '../db/repositories/sessionTasksRepo'
