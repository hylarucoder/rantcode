/**
 * SessionTask Repository
 *
 * Database operations for SessionTask, SessionRun, SessionTurn entities.
 * Follows the same patterns as session.ts for consistency.
 */

import { eq, desc, and, inArray } from 'drizzle-orm'
import { getDatabase } from '../client'
import {
  sessionTasks,
  sessionRuns,
  sessionTurns,
  type SessionTaskRow,
  type SessionRunRow,
  type SessionTurnRow
} from '../schema'
import type {
  SessionTask,
  SessionRun,
  SessionTurn,
  SessionTaskStatus,
  SessionRunStatus,
  SessionTurnStatus,
  SessionTurnInput,
  SessionTurnOutput,
  RunnerSnapshot,
  SessionError
} from '@shared/schemas/session'

// ============================================================================
// Row to Entity Converters
// ============================================================================

function rowToSessionTask(
  row: SessionTaskRow,
  runs?: SessionRun[],
  turns?: SessionTurn[]
): SessionTask {
  return {
    id: row.id,
    title: row.title,
    source: row.source as SessionTask['source'],
    sourceRef: row.sourceRef ?? undefined,
    defaultAgentId: row.defaultAgentId ?? undefined,
    defaultRunnerId: row.defaultRunnerId ?? undefined,
    workspace: {
      vaultId: row.vaultId,
      workingDir: row.workingDir ?? undefined
    },
    queuePolicy: row.queuePolicy as 'queue' | 'direct',
    priority: row.priority ?? undefined,
    queueJobId: row.queueJobId ?? undefined,
    enqueuedAt: row.enqueuedAt ?? undefined,
    status: row.status as SessionTaskStatus,
    createdAt: row.createdAt,
    startedAt: row.startedAt ?? undefined,
    finishedAt: row.finishedAt ?? undefined,
    contextId: row.contextId ?? undefined,
    archived: row.archived ?? false,
    tags: parseStringArray(row.tags),
    runs,
    turns
  }
}

function parseStringArray(value?: string | null): string[] | undefined {
  if (!value) return undefined
  try {
    const parsed = JSON.parse(value) as unknown
    if (!Array.isArray(parsed)) return undefined
    if (!parsed.every((item) => typeof item === 'string')) return undefined
    return parsed
  } catch {
    return undefined
  }
}

function rowToSessionRun(row: SessionRunRow): SessionRun {
  return {
    id: row.id,
    sessionTaskId: row.sessionTaskId,
    runnerSnapshot: JSON.parse(row.runnerSnapshot) as RunnerSnapshot,
    contextId: row.contextId ?? undefined,
    status: row.status as SessionRunStatus,
    startedAt: row.startedAt ?? undefined,
    finishedAt: row.finishedAt ?? undefined
  }
}

function rowToSessionTurn(row: SessionTurnRow): SessionTurn {
  return {
    id: row.id,
    sessionTaskId: row.sessionTaskId,
    sessionRunId: row.sessionRunId,
    index: row.index,
    input: JSON.parse(row.input) as SessionTurnInput,
    output: JSON.parse(row.output) as SessionTurnOutput,
    traceId: row.traceId,
    status: row.status as SessionTurnStatus,
    createdAt: row.createdAt,
    startedAt: row.startedAt ?? undefined,
    finishedAt: row.finishedAt ?? undefined,
    error: row.error ? (JSON.parse(row.error) as SessionError) : undefined
  }
}

// ============================================================================
// SessionTask Operations
// ============================================================================

/**
 * List all session tasks for a vault
 */
export async function listSessionTasks(
  vaultId: string,
  options?: { includeArchived?: boolean; status?: SessionTaskStatus }
): Promise<SessionTask[]> {
  const db = getDatabase()
  const includeArchived = options?.includeArchived ?? false

  let whereCondition = eq(sessionTasks.vaultId, vaultId)

  if (!includeArchived) {
    whereCondition = and(whereCondition, eq(sessionTasks.archived, false))!
  }

  if (options?.status) {
    whereCondition = and(whereCondition, eq(sessionTasks.status, options.status))!
  }

  const rows = await db
    .select()
    .from(sessionTasks)
    .where(whereCondition)
    .orderBy(desc(sessionTasks.createdAt))

  return rows.map((row) => rowToSessionTask(row))
}

/**
 * Get a single session task with its runs and turns
 */
export async function getSessionTask(
  sessionTaskId: string,
  options?: { includeRuns?: boolean; includeTurns?: boolean }
): Promise<SessionTask | null> {
  const db = getDatabase()

  const [row] = await db
    .select()
    .from(sessionTasks)
    .where(eq(sessionTasks.id, sessionTaskId))
    .limit(1)

  if (!row) return null

  let runs: SessionRun[] | undefined
  let turns: SessionTurn[] | undefined

  if (options?.includeRuns) {
    const runRows = await db
      .select()
      .from(sessionRuns)
      .where(eq(sessionRuns.sessionTaskId, sessionTaskId))
      .orderBy(sessionRuns.startedAt)
    runs = runRows.map(rowToSessionRun)
  }

  if (options?.includeTurns) {
    const turnRows = await db
      .select()
      .from(sessionTurns)
      .where(eq(sessionTurns.sessionTaskId, sessionTaskId))
      .orderBy(sessionTurns.index)
    turns = turnRows.map(rowToSessionTurn)
  }

  return rowToSessionTask(row, runs, turns)
}

/**
 * Create a new session task
 */
export async function createSessionTask(
  task: Omit<SessionTask, 'runs' | 'turns'>
): Promise<SessionTask> {
  const db = getDatabase()

  await db.insert(sessionTasks).values({
    id: task.id,
    title: task.title,
    source: task.source,
    sourceRef: task.sourceRef ?? null,
    defaultAgentId: task.defaultAgentId ?? null,
    defaultRunnerId: task.defaultRunnerId ?? null,
    vaultId: task.workspace.vaultId,
    workingDir: task.workspace.workingDir ?? null,
    queuePolicy: task.queuePolicy,
    priority: task.priority ?? null,
    queueJobId: task.queueJobId ?? null,
    enqueuedAt: task.enqueuedAt ?? null,
    status: task.status,
    createdAt: task.createdAt,
    startedAt: task.startedAt ?? null,
    finishedAt: task.finishedAt ?? null,
    contextId: task.contextId ?? null,
    archived: task.archived ?? false,
    tags: task.tags ? JSON.stringify(task.tags) : null
  })

  return { ...task, runs: [], turns: [] }
}

/**
 * Update a session task
 */
export async function updateSessionTask(
  sessionTaskId: string,
  patch: Partial<
    Pick<
      SessionTask,
      | 'title'
      | 'status'
      | 'startedAt'
      | 'finishedAt'
      | 'contextId'
      | 'archived'
      | 'tags'
      | 'queueJobId'
      | 'enqueuedAt'
    >
  >
): Promise<void> {
  const db = getDatabase()

  const updateData: Partial<typeof sessionTasks.$inferInsert> = {}

  if (patch.title !== undefined) updateData.title = patch.title
  if (patch.status !== undefined) updateData.status = patch.status
  if (patch.startedAt !== undefined) updateData.startedAt = patch.startedAt
  if (patch.finishedAt !== undefined) updateData.finishedAt = patch.finishedAt
  if (patch.contextId !== undefined) updateData.contextId = patch.contextId
  if (patch.archived !== undefined) updateData.archived = patch.archived
  if (patch.tags !== undefined) updateData.tags = JSON.stringify(patch.tags)
  if (patch.queueJobId !== undefined) updateData.queueJobId = patch.queueJobId
  if (patch.enqueuedAt !== undefined) updateData.enqueuedAt = patch.enqueuedAt

  if (Object.keys(updateData).length > 0) {
    await db.update(sessionTasks).set(updateData).where(eq(sessionTasks.id, sessionTaskId))
  }
}

/**
 * Delete a session task (cascades to runs and turns)
 */
export async function deleteSessionTask(sessionTaskId: string): Promise<void> {
  const db = getDatabase()
  await db.delete(sessionTasks).where(eq(sessionTasks.id, sessionTaskId))
}

// ============================================================================
// SessionRun Operations
// ============================================================================

/**
 * Create a new session run
 */
export async function createSessionRun(run: SessionRun): Promise<SessionRun> {
  const db = getDatabase()

  await db.insert(sessionRuns).values({
    id: run.id,
    sessionTaskId: run.sessionTaskId,
    runnerSnapshot: JSON.stringify(run.runnerSnapshot),
    contextId: run.contextId ?? null,
    status: run.status,
    startedAt: run.startedAt ?? null,
    finishedAt: run.finishedAt ?? null
  })

  return run
}

/**
 * Update a session run
 */
export async function updateSessionRun(
  sessionRunId: string,
  patch: Partial<Pick<SessionRun, 'status' | 'contextId' | 'startedAt' | 'finishedAt'>>
): Promise<void> {
  const db = getDatabase()

  const updateData: Partial<typeof sessionRuns.$inferInsert> = {}

  if (patch.status !== undefined) updateData.status = patch.status
  if (patch.contextId !== undefined) updateData.contextId = patch.contextId
  if (patch.startedAt !== undefined) updateData.startedAt = patch.startedAt
  if (patch.finishedAt !== undefined) updateData.finishedAt = patch.finishedAt

  if (Object.keys(updateData).length > 0) {
    await db.update(sessionRuns).set(updateData).where(eq(sessionRuns.id, sessionRunId))
  }
}

/**
 * Get runs for a task
 */
export async function getSessionRuns(sessionTaskId: string): Promise<SessionRun[]> {
  const db = getDatabase()
  const rows = await db
    .select()
    .from(sessionRuns)
    .where(eq(sessionRuns.sessionTaskId, sessionTaskId))
    .orderBy(sessionRuns.startedAt)
  return rows.map(rowToSessionRun)
}

// ============================================================================
// SessionTurn Operations
// ============================================================================

/**
 * Create a new session turn
 */
export async function createSessionTurn(turn: SessionTurn): Promise<SessionTurn> {
  const db = getDatabase()

  await db.insert(sessionTurns).values({
    id: turn.id,
    sessionTaskId: turn.sessionTaskId,
    sessionRunId: turn.sessionRunId,
    index: turn.index,
    input: JSON.stringify(turn.input),
    output: JSON.stringify(turn.output),
    traceId: turn.traceId,
    status: turn.status,
    createdAt: turn.createdAt,
    startedAt: turn.startedAt ?? null,
    finishedAt: turn.finishedAt ?? null,
    error: turn.error ? JSON.stringify(turn.error) : null
  })

  return turn
}

/**
 * Update a session turn
 */
export async function updateSessionTurn(
  sessionTurnId: string,
  patch: Partial<Pick<SessionTurn, 'output' | 'status' | 'startedAt' | 'finishedAt' | 'error'>>
): Promise<void> {
  const db = getDatabase()

  const updateData: Partial<typeof sessionTurns.$inferInsert> = {}

  if (patch.output !== undefined) updateData.output = JSON.stringify(patch.output)
  if (patch.status !== undefined) updateData.status = patch.status
  if (patch.startedAt !== undefined) updateData.startedAt = patch.startedAt
  if (patch.finishedAt !== undefined) updateData.finishedAt = patch.finishedAt
  if (patch.error !== undefined) updateData.error = JSON.stringify(patch.error)

  if (Object.keys(updateData).length > 0) {
    await db.update(sessionTurns).set(updateData).where(eq(sessionTurns.id, sessionTurnId))
  }
}

/**
 * Get turns for a task
 */
export async function getSessionTurns(sessionTaskId: string): Promise<SessionTurn[]> {
  const db = getDatabase()
  const rows = await db
    .select()
    .from(sessionTurns)
    .where(eq(sessionTurns.sessionTaskId, sessionTaskId))
    .orderBy(sessionTurns.index)
  return rows.map(rowToSessionTurn)
}

/**
 * Get a turn by traceId
 */
export async function getSessionTurnByTraceId(traceId: string): Promise<SessionTurn | null> {
  const db = getDatabase()
  const [row] = await db
    .select()
    .from(sessionTurns)
    .where(eq(sessionTurns.traceId, traceId))
    .limit(1)
  return row ? rowToSessionTurn(row) : null
}

// ============================================================================
// Cleanup Operations
// ============================================================================

/**
 * Cleanup stale running session tasks on app startup
 */
export async function cleanupStaleSessionTasks(): Promise<number> {
  const db = getDatabase()

  // Find all running tasks
  const staleTasks = await db
    .select({ id: sessionTasks.id })
    .from(sessionTasks)
    .where(eq(sessionTasks.status, 'running'))

  if (staleTasks.length === 0) return 0

  const now = Date.now()

  // Mark them as error
  for (const task of staleTasks) {
    await db
      .update(sessionTasks)
      .set({
        status: 'error',
        finishedAt: now
      })
      .where(eq(sessionTasks.id, task.id))
  }

  // Also cleanup any running turns
  const staleTaskIds = staleTasks.map((t) => t.id)
  await db
    .update(sessionTurns)
    .set({
      status: 'error',
      finishedAt: now,
      error: JSON.stringify({ code: 'INTERRUPTED', message: 'Task interrupted (app restart)' })
    })
    .where(
      and(inArray(sessionTurns.sessionTaskId, staleTaskIds), eq(sessionTurns.status, 'running'))
    )

  console.log(`[DB] Cleaned up ${staleTasks.length} stale running session tasks`)
  return staleTasks.length
}
