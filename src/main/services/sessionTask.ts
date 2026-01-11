/**
 * SessionTask Manager Service
 *
 * High-level service for managing SessionTask lifecycle.
 * Coordinates between repository, queue, and runners.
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
} from '../db/repositories/sessionTaskRepo'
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
import { loggerService } from './loggerService'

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

  // Create run
  const run = factoryCreateSessionRun({
    sessionTaskId,
    runnerSnapshot
  })
  await repoCreateSessionRun(run)

  // Create first turn
  const turn = factoryCreateSessionTurn({
    sessionTaskId,
    sessionRunId: run.id,
    index: 0,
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
 * Append a new turn to an existing task
 */
export async function appendTurn(
  sessionTaskId: string,
  sessionRunId: string,
  input: SessionTurnInput
): Promise<SessionTurn> {
  // Get current turn count for index
  const existingTurns = await getSessionTurns(sessionTaskId)
  const index = existingTurns.length

  const turn = factoryCreateSessionTurn({
    sessionTaskId,
    sessionRunId,
    index,
    input
  })

  await repoCreateSessionTurn(turn)
  log.info('turn-appended', { taskId: sessionTaskId, turnId: turn.id, index })
  return turn
}

/**
 * Start execution of a task
 */
export async function startTask(sessionTaskId: string): Promise<void> {
  await repoUpdateSessionTask(sessionTaskId, {
    status: 'running',
    startedAt: Date.now()
  })
  log.info('task-started', { taskId: sessionTaskId })
}

/**
 * Start execution of a run
 */
export async function startRun(sessionRunId: string): Promise<void> {
  await repoUpdateSessionRun(sessionRunId, {
    status: 'running',
    startedAt: Date.now()
  })
  log.info('run-started', { runId: sessionRunId })
}

/**
 * Start execution of a turn
 */
export async function startTurn(sessionTurnId: string): Promise<void> {
  await repoUpdateSessionTurn(sessionTurnId, {
    status: 'running',
    startedAt: Date.now()
  })
  log.info('turn-started', { turnId: sessionTurnId })
}

/**
 * Complete a turn successfully
 */
export async function completeTurn(
  sessionTurnId: string,
  output: SessionTurn['output']
): Promise<void> {
  await repoUpdateSessionTurn(sessionTurnId, {
    status: 'success',
    finishedAt: Date.now(),
    output
  })
  log.info('turn-completed', { turnId: sessionTurnId })
}

/**
 * Fail a turn with error
 */
export async function failTurn(
  sessionTurnId: string,
  error: { code: string; message: string }
): Promise<void> {
  await repoUpdateSessionTurn(sessionTurnId, {
    status: 'error',
    finishedAt: Date.now(),
    error
  })
  log.info('turn-failed', { turnId: sessionTurnId, error })
}

/**
 * Complete a run
 */
export async function completeRun(sessionRunId: string, contextId?: string): Promise<void> {
  await repoUpdateSessionRun(sessionRunId, {
    status: 'success',
    finishedAt: Date.now(),
    contextId
  })
  log.info('run-completed', { runId: sessionRunId })
}

/**
 * Fail a run
 */
export async function failRun(sessionRunId: string): Promise<void> {
  await repoUpdateSessionRun(sessionRunId, {
    status: 'error',
    finishedAt: Date.now()
  })
  log.info('run-failed', { runId: sessionRunId })
}

/**
 * Complete a task successfully
 */
export async function completeTask(sessionTaskId: string): Promise<void> {
  await repoUpdateSessionTask(sessionTaskId, {
    status: 'success',
    finishedAt: Date.now()
  })
  log.info('task-completed', { taskId: sessionTaskId })
}

/**
 * Fail a task
 */
export async function failTask(sessionTaskId: string): Promise<void> {
  await repoUpdateSessionTask(sessionTaskId, {
    status: 'error',
    finishedAt: Date.now()
  })
  log.info('task-failed', { taskId: sessionTaskId })
}

/**
 * Cancel a task
 */
export async function cancelTask(sessionTaskId: string): Promise<void> {
  await repoUpdateSessionTask(sessionTaskId, {
    status: 'cancelled',
    finishedAt: Date.now()
  })
  log.info('task-cancelled', { taskId: sessionTaskId })
}

/**
 * Archive a task
 */
export async function archiveTask(sessionTaskId: string): Promise<void> {
  await repoUpdateSessionTask(sessionTaskId, {
    archived: true
  })
  log.info('task-archived', { taskId: sessionTaskId })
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

export { listSessionTasks } from '../db/repositories/sessionTaskRepo'
export { getSessionTask } from '../db/repositories/sessionTaskRepo'
export { getSessionRuns } from '../db/repositories/sessionTaskRepo'
export { getSessionTurns } from '../db/repositories/sessionTaskRepo'
export { deleteSessionTask } from '../db/repositories/sessionTaskRepo'
