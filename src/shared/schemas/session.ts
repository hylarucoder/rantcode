/**
 * Session-related Zod schemas
 *
 * Defines the core types for the SessionTask architecture:
 * - SessionTask: A complete AI task/session container
 * - SessionRun: A single Runner execution record
 * - SessionTurn: A single request-response cycle
 *
 * These types are distinct from Kanban Task (src/shared/schemas/task.ts)
 * which is used for backlog/todo/doing workflow management.
 */

import { z } from 'zod'

// ============================================================================
// Enums & Constants
// ============================================================================

/**
 * Source of the session task - where it was initiated from
 */
export const SessionTaskSourceSchema = z.enum([
  'manual',      // User typed directly
  'playbook',    // Initiated from a Playbook template
  'skill',       // Triggered by a Skill
  'command',     // Called from a Command
  'automation'   // Triggered by automation/workflow
])

/**
 * Status of the session task lifecycle
 */
export const SessionTaskStatusSchema = z.enum([
  'draft',       // Not yet submitted
  'queued',      // Submitted, waiting in queue
  'running',     // Currently executing
  'waiting_user', // Waiting for user input/confirmation
  'success',     // Completed successfully
  'error',       // Failed with error
  'cancelled'    // Cancelled by user
])

/**
 * Status of a session run
 */
export const SessionRunStatusSchema = z.enum([
  'pending',
  'running',
  'success',
  'error',
  'cancelled'
])

/**
 * Status of a session turn
 */
export const SessionTurnStatusSchema = z.enum([
  'pending',
  'running',
  'success',
  'error'
])

// ============================================================================
// Sub-schemas
// ============================================================================

/**
 * Workspace configuration for a session task
 */
export const SessionTaskWorkspaceSchema = z.object({
  vaultId: z.string(),
  workingDir: z.string().optional()
})

/**
 * Snapshot of runner configuration at execution time
 */
export const RunnerSnapshotSchema = z.object({
  runnerId: z.string(),
  provider: z.string(),
  model: z.string(),
  version: z.string().optional(),
  params: z.record(z.string(), z.unknown()).optional()
})

/**
 * Mention in user input (file, skill, etc.)
 */
export const MentionSchema = z.object({
  type: z.enum(['file', 'skill', 'agent', 'url']),
  value: z.string(),
  displayText: z.string().optional()
})

/**
 * Attachment in user input
 */
export const AttachmentSchema = z.object({
  type: z.enum(['file', 'image', 'url']),
  path: z.string(),
  mimeType: z.string().optional()
})

/**
 * Tool call record
 */
export const ToolCallSchema = z.object({
  id: z.string(),
  toolName: z.string(),
  input: z.record(z.string(), z.unknown()),
  output: z.record(z.string(), z.unknown()).optional(),
  status: z.enum(['pending', 'running', 'success', 'error']).optional()
})

/**
 * Artifact generated during execution
 */
export const ArtifactSchema = z.object({
  id: z.string(),
  kind: z.enum(['file', 'image', 'log']),
  path: z.string(),
  preview: z.string().optional()
})

/**
 * Turn input - what the user sends
 */
export const SessionTurnInputSchema = z.object({
  content: z.string(),
  mentions: z.array(MentionSchema).optional(),
  attachments: z.array(AttachmentSchema).optional()
})

/**
 * Turn output - what the AI responds with
 */
export const SessionTurnOutputSchema = z.object({
  content: z.string(),
  thinking: z.string().optional(),
  toolCalls: z.array(ToolCallSchema).optional(),
  artifacts: z.array(ArtifactSchema).optional()
})

/**
 * Error information
 */
export const SessionErrorSchema = z.object({
  code: z.string(),
  message: z.string()
})

// ============================================================================
// Core Entities
// ============================================================================

/**
 * SessionTurn - A single request-response cycle
 */
export const SessionTurnSchema = z.object({
  id: z.string(),
  sessionTaskId: z.string(),
  sessionRunId: z.string(),
  index: z.number(),
  
  input: SessionTurnInputSchema,
  output: SessionTurnOutputSchema,
  
  traceId: z.string(),
  status: SessionTurnStatusSchema,
  
  createdAt: z.number(),
  startedAt: z.number().optional(),
  finishedAt: z.number().optional(),
  
  error: SessionErrorSchema.optional()
})

/**
 * SessionRun - A single Runner execution record
 */
export const SessionRunSchema = z.object({
  id: z.string(),
  sessionTaskId: z.string(),
  
  runnerSnapshot: RunnerSnapshotSchema,
  contextId: z.string().optional(),
  
  status: SessionRunStatusSchema,
  startedAt: z.number().optional(),
  finishedAt: z.number().optional()
})

/**
 * SessionTask - The top-level task container
 */
export const SessionTaskSchema = z.object({
  id: z.string(),
  title: z.string(),
  
  // Source
  source: SessionTaskSourceSchema,
  sourceRef: z.string().optional(),
  
  // Configuration
  defaultAgentId: z.string().optional(),
  defaultRunnerId: z.string().optional(),
  workspace: SessionTaskWorkspaceSchema,
  
  // Queue policy
  queuePolicy: z.enum(['queue', 'direct']).default('queue'),
  priority: z.number().optional(),
  queueJobId: z.string().optional(),
  enqueuedAt: z.number().optional(),
  
  // Lifecycle
  status: SessionTaskStatusSchema,
  createdAt: z.number(),
  startedAt: z.number().optional(),
  finishedAt: z.number().optional(),
  
  // Execution records (populated when loaded)
  runs: z.array(SessionRunSchema).optional(),
  turns: z.array(SessionTurnSchema).optional(),
  
  // Context (for session continuity)
  contextId: z.string().optional(),
  
  // Metadata
  archived: z.boolean().optional(),
  tags: z.array(z.string()).optional()
})

// ============================================================================
// RunnerEvent Types
// ============================================================================

/**
 * Base fields for all runner events
 */
export const RunnerEventBaseSchema = z.object({
  id: z.string(),
  sessionRunId: z.string(),
  sessionTurnId: z.string(),
  createdAt: z.number()
})

/**
 * Text delta event - streaming text output (incremental)
 */
export const RunnerEventTextDeltaSchema = RunnerEventBaseSchema.extend({
  type: z.literal('text_delta'),
  delta: z.string()
})

/**
 * Text replace event - full content replacement (not delta)
 * Used when the source sends cumulative content rather than increments
 */
export const RunnerEventTextReplaceSchema = RunnerEventBaseSchema.extend({
  type: z.literal('text_replace'),
  text: z.string()
})

/**
 * Thinking delta event - streaming thinking output (incremental)
 */
export const RunnerEventThinkingDeltaSchema = RunnerEventBaseSchema.extend({
  type: z.literal('thinking_delta'),
  delta: z.string()
})

/**
 * Thinking replace event - full thinking content replacement (not delta)
 */
export const RunnerEventThinkingReplaceSchema = RunnerEventBaseSchema.extend({
  type: z.literal('thinking_replace'),
  text: z.string()
})

/**
 * Tool call event
 */
export const RunnerEventToolCallSchema = RunnerEventBaseSchema.extend({
  type: z.literal('tool_call'),
  toolName: z.string(),
  input: z.record(z.string(), z.unknown()),
  output: z.record(z.string(), z.unknown()).optional()
})

/**
 * Artifact event - file/image generated
 */
export const RunnerEventArtifactSchema = RunnerEventBaseSchema.extend({
  type: z.literal('artifact'),
  path: z.string(),
  kind: z.enum(['file', 'image', 'log']),
  preview: z.string().optional()
})

/**
 * Error event
 */
export const RunnerEventErrorSchema = RunnerEventBaseSchema.extend({
  type: z.literal('error'),
  code: z.string(),
  message: z.string()
})

/**
 * Context event - for session continuity
 */
export const RunnerEventContextSchema = RunnerEventBaseSchema.extend({
  type: z.literal('context'),
  contextId: z.string()
})

/**
 * Union of all runner event types
 */
export const RunnerEventSchema = z.discriminatedUnion('type', [
  RunnerEventTextDeltaSchema,
  RunnerEventTextReplaceSchema,
  RunnerEventThinkingDeltaSchema,
  RunnerEventThinkingReplaceSchema,
  RunnerEventToolCallSchema,
  RunnerEventArtifactSchema,
  RunnerEventErrorSchema,
  RunnerEventContextSchema
])

// ============================================================================
// Type Exports
// ============================================================================

export type SessionTaskSource = z.infer<typeof SessionTaskSourceSchema>
export type SessionTaskStatus = z.infer<typeof SessionTaskStatusSchema>
export type SessionRunStatus = z.infer<typeof SessionRunStatusSchema>
export type SessionTurnStatus = z.infer<typeof SessionTurnStatusSchema>

export type SessionTaskWorkspace = z.infer<typeof SessionTaskWorkspaceSchema>
export type RunnerSnapshot = z.infer<typeof RunnerSnapshotSchema>
export type Mention = z.infer<typeof MentionSchema>
export type Attachment = z.infer<typeof AttachmentSchema>
export type ToolCall = z.infer<typeof ToolCallSchema>
export type Artifact = z.infer<typeof ArtifactSchema>
export type SessionTurnInput = z.infer<typeof SessionTurnInputSchema>
export type SessionTurnOutput = z.infer<typeof SessionTurnOutputSchema>
export type SessionError = z.infer<typeof SessionErrorSchema>

export type SessionTurn = z.infer<typeof SessionTurnSchema>
export type SessionRun = z.infer<typeof SessionRunSchema>
export type SessionTask = z.infer<typeof SessionTaskSchema>

export type RunnerEventBase = z.infer<typeof RunnerEventBaseSchema>
export type RunnerEventTextDelta = z.infer<typeof RunnerEventTextDeltaSchema>
export type RunnerEventTextReplace = z.infer<typeof RunnerEventTextReplaceSchema>
export type RunnerEventThinkingDelta = z.infer<typeof RunnerEventThinkingDeltaSchema>
export type RunnerEventThinkingReplace = z.infer<typeof RunnerEventThinkingReplaceSchema>
export type RunnerEventToolCall = z.infer<typeof RunnerEventToolCallSchema>
export type RunnerEventArtifact = z.infer<typeof RunnerEventArtifactSchema>
export type RunnerEventError = z.infer<typeof RunnerEventErrorSchema>
export type RunnerEventContext = z.infer<typeof RunnerEventContextSchema>
export type RunnerEvent = z.infer<typeof RunnerEventSchema>

// ============================================================================
// Runtime Validators
// ============================================================================

/**
 * Helper to create parse and safeParse functions
 */
function createParsers<T>(schema: z.ZodSchema<T>) {
  return {
    parse: (data: unknown): T => schema.parse(data),
    safeParse: (data: unknown): T | null => {
      const result = schema.safeParse(data)
      return result.success ? result.data : null
    }
  }
}

export const {
  parse: parseSessionTask,
  safeParse: safeParseSessionTask
} = createParsers(SessionTaskSchema)

export const {
  parse: parseSessionRun,
  safeParse: safeParseSessionRun
} = createParsers(SessionRunSchema)

export const {
  parse: parseSessionTurn,
  safeParse: safeParseSessionTurn
} = createParsers(SessionTurnSchema)

export const {
  parse: parseRunnerEvent,
  safeParse: safeParseRunnerEvent
} = createParsers(RunnerEventSchema)

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create a new SessionTask with defaults
 */
export function createSessionTask(
  params: Pick<SessionTask, 'title' | 'source' | 'workspace'> &
    Partial<Omit<SessionTask, 'id' | 'createdAt' | 'status'>>
): SessionTask {
  return {
    id: crypto.randomUUID(),
    status: 'draft',
    createdAt: Date.now(),
    queuePolicy: 'queue',
    ...params,
    runs: [],
    turns: []
  }
}

/**
 * Create a new SessionRun with defaults
 */
export function createSessionRun(
  params: Pick<SessionRun, 'sessionTaskId' | 'runnerSnapshot'> &
    Partial<Omit<SessionRun, 'id' | 'status'>>
): SessionRun {
  return {
    id: crypto.randomUUID(),
    status: 'pending',
    ...params
  }
}

/**
 * Create a new SessionTurn with defaults
 */
export function createSessionTurn(
  params: Pick<SessionTurn, 'sessionTaskId' | 'sessionRunId' | 'index' | 'input'> &
    Partial<Omit<SessionTurn, 'id' | 'createdAt' | 'status' | 'output' | 'traceId'>>
): SessionTurn {
  return {
    id: crypto.randomUUID(),
    traceId: crypto.randomUUID(),
    status: 'pending',
    createdAt: Date.now(),
    output: { content: '' },
    ...params
  }
}
