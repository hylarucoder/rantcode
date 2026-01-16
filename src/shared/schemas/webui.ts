import { z } from 'zod'

// ============================================================================
// Docs Watcher Events (Notify channel)
// ============================================================================

/**
 * Docs Watcher Change Type Schema
 */
export const docsWatcherChangeTypeSchema = z.enum(['add', 'change', 'unlink'])

export type DocsWatcherChangeType = z.infer<typeof docsWatcherChangeTypeSchema>

/**
 * Docs Watcher Ready Event Schema
 */
export const docsWatcherReadySchema = z.object({
  vaultId: z.string().optional(),
  kind: z.literal('ready'),
  root: z.string()
})

/**
 * Docs Watcher Error Event Schema
 */
export const docsWatcherErrorSchema = z.object({
  vaultId: z.string().optional(),
  kind: z.literal('error'),
  message: z.string()
})

/**
 * Docs Watcher File Event Schema
 */
export const docsWatcherFileSchema = z.object({
  vaultId: z.string().optional(),
  kind: z.literal('file'),
  changeType: docsWatcherChangeTypeSchema,
  path: z.string(),
  updatedAt: z.number(),
  content: z.string().optional()
})

/**
 * Docs Watcher Event Schema (Discriminated Union)
 */
export const docsWatcherEventSchema = z.discriminatedUnion('kind', [
  docsWatcherReadySchema,
  docsWatcherErrorSchema,
  docsWatcherFileSchema
])

export type DocsWatcherEvent = z.infer<typeof docsWatcherEventSchema>

// ============================================================================
// Runner Events (Notify channel)
// ============================================================================

/**
 * Runner Event Start Schema
 */
export const runnerEventStartSchema = z.object({
  type: z.literal('start'),
  traceId: z.string(),
  command: z.array(z.string()),
  cwd: z.string()
})

/**
 * Runner Event Log Schema
 */
export const runnerEventLogSchema = z.object({
  type: z.literal('log'),
  traceId: z.string(),
  stream: z.enum(['stdout', 'stderr']),
  data: z.string()
})

/**
 * Runner Event Exit Schema
 */
export const runnerEventExitSchema = z.object({
  type: z.literal('exit'),
  traceId: z.string(),
  code: z.number().nullable(),
  signal: z.string().nullable(),
  durationMs: z.number()
})

/**
 * Runner Event Context Schema
 */
export const runnerEventContextSchema = z.object({
  type: z.literal('context'),
  traceId: z.string(),
  contextId: z.string(),
  // Optional session binding (for direct use as SessionEvent)
  id: z.string().optional(),
  sessionRunId: z.string().optional(),
  sessionTurnId: z.string().optional(),
  createdAt: z.number().optional()
})

/**
 * Runner Event Error Schema
 */
export const runnerEventErrorSchema = z.object({
  type: z.literal('error'),
  traceId: z.string(),
  code: z.string(),
  message: z.string(),
  // Optional session binding (for direct use as SessionEvent)
  id: z.string().optional(),
  sessionRunId: z.string().optional(),
  sessionTurnId: z.string().optional(),
  createdAt: z.number().optional()
})

/**
 * Runner Event Text Delta Schema
 */
export const runnerEventTextDeltaSchema = z.object({
  type: z.literal('text_delta'),
  traceId: z.string(),
  delta: z.string(),
  // Optional session binding (for direct use as SessionEvent)
  id: z.string().optional(),
  sessionRunId: z.string().optional(),
  sessionTurnId: z.string().optional(),
  createdAt: z.number().optional()
})

/**
 * Runner Event Text Replace Schema
 */
export const runnerEventTextReplaceSchema = z.object({
  type: z.literal('text_replace'),
  traceId: z.string(),
  text: z.string(),
  // Optional session binding (for direct use as SessionEvent)
  id: z.string().optional(),
  sessionRunId: z.string().optional(),
  sessionTurnId: z.string().optional(),
  createdAt: z.number().optional()
})

/**
 * Runner Event Thinking Delta Schema
 */
export const runnerEventThinkingDeltaSchema = z.object({
  type: z.literal('thinking_delta'),
  traceId: z.string(),
  delta: z.string(),
  // Optional session binding (for direct use as SessionEvent)
  id: z.string().optional(),
  sessionRunId: z.string().optional(),
  sessionTurnId: z.string().optional(),
  createdAt: z.number().optional()
})

/**
 * Runner Event Thinking Replace Schema
 */
export const runnerEventThinkingReplaceSchema = z.object({
  type: z.literal('thinking_replace'),
  traceId: z.string(),
  text: z.string(),
  // Optional session binding (for direct use as SessionEvent)
  id: z.string().optional(),
  sessionRunId: z.string().optional(),
  sessionTurnId: z.string().optional(),
  createdAt: z.number().optional()
})

/**
 * Runner Event Trace Schema - carries parsed TraceSession data
 */
export const runnerEventTraceSchema = z.object({
  type: z.literal('trace'),
  traceId: z.string(),
  sessions: z.array(z.any()) // TraceSession[] - using any to avoid circular deps with shared/types/trace
})

/**
 * Runner Event Tool Call Schema - for streaming tool usage
 */
export const runnerEventToolCallSchema = z.object({
  type: z.literal('tool_call'),
  traceId: z.string(),
  toolName: z.string(),
  input: z.record(z.string(), z.unknown()),
  output: z.record(z.string(), z.unknown()).optional(),
  // Optional session binding (for direct use as SessionEvent)
  id: z.string().optional(),
  sessionRunId: z.string().optional(),
  sessionTurnId: z.string().optional(),
  createdAt: z.number().optional()
})

/**
 * Runner Event Artifact Schema
 */
export const runnerEventArtifactSchema = z.object({
  type: z.literal('artifact'),
  traceId: z.string(),
  path: z.string(),
  kind: z.enum(['file', 'image', 'log']),
  preview: z.string().optional(),
  // Optional session binding (for direct use as SessionEvent)
  id: z.string().optional(),
  sessionRunId: z.string().optional(),
  sessionTurnId: z.string().optional(),
  createdAt: z.number().optional()
})

/**
 * Runner Event Schema (Discriminated Union)
 */
export const runnerEventSchema = z.discriminatedUnion('type', [
  runnerEventStartSchema,
  runnerEventLogSchema,
  runnerEventExitSchema,
  runnerEventContextSchema,
  runnerEventErrorSchema,
  runnerEventTextDeltaSchema,
  runnerEventTextReplaceSchema,
  runnerEventThinkingDeltaSchema,
  runnerEventThinkingReplaceSchema,
  runnerEventTraceSchema,
  runnerEventToolCallSchema,
  runnerEventArtifactSchema
])

export type RunnerEvent = z.infer<typeof runnerEventSchema>

// ============================================================================
// Runner Run Options
// ============================================================================

/**
 * Runner Run Options Schema
 * 注意：RUNNER_VALUES 需要从 ../runners 导入，为避免循环依赖，
 * 这里使用 z.enum() 的内联形式
 */
export const runnerRunOptionsSchema = z.object({
  runner: z.enum(['opencode', 'opencode-glm', 'opencode-kimi', 'opencode-minimax']).optional(),
  vaultId: z.string().optional(),
  prompt: z.string(),
  extraArgs: z.array(z.string()).optional(),
  timeoutMs: z.number().optional(),
  traceId: z.string().optional(),
  contextId: z.string().optional(),
  // Session binding - when provided, events will carry these IDs
  sessionRunId: z.string().optional(),
  sessionTurnId: z.string().optional()
})

export type RunnerRunOptions = z.infer<typeof runnerRunOptionsSchema>
