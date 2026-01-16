import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core'

/**
 * Sessions 表 - 会话
 *
 * 每个会话属于一个vault，包含多条消息
 */
export const sessions = sqliteTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    vaultId: text('project_id').notNull(),
    title: text('title').notNull(),
    /** 各 runner 的 CLI 上下文标识映射，JSON 字符串 */
    runnerContexts: text('runner_contexts'),
    /** 是否已归档（不删除但隐藏） */
    archived: integer('archived', { mode: 'boolean' }).default(false),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull()
  },
  (table) => [index('sessions_vault_idx').on(table.vaultId)]
)

/**
 * Messages 表 - 消息
 *
 * 每条消息属于一个会话
 */
export const messages = sqliteTable(
  'messages',
  {
    id: text('id').primaryKey(),
    sessionId: text('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    role: text('role').notNull(), // 'user' | 'assistant'
    content: text('content').notNull(),
    /** 执行追踪标识（用于关联 RunnerEvent） */
    traceId: text('trace_id'),
    status: text('status'), // 'running' | 'success' | 'error'
    /** 执行日志，JSON 字符串 */
    logs: text('logs'),
    output: text('output'),
    errorMessage: text('error_message'),
    /** 任务开始执行的时间戳（ms） */
    startedAt: integer('started_at', { mode: 'number' }),
    /** 执行任务的 runner */
    runner: text('runner'),
    /** 消息创建顺序 */
    createdAt: text('created_at').notNull()
  },
  (table) => [index('messages_session_idx').on(table.sessionId)]
)

// 导出类型
export type SessionRow = typeof sessions.$inferSelect
export type NewSessionRow = typeof sessions.$inferInsert
export type MessageRow = typeof messages.$inferSelect
export type NewMessageRow = typeof messages.$inferInsert

// ============================================================================
// SessionTask Architecture Tables (new)
// ============================================================================

/**
 * SessionTasks 表 - 任务容器
 *
 * 对应 SessionTask 类型，是 AI 交互的顶层容器
 */
export const sessionTasks = sqliteTable(
  'session_tasks',
  {
    id: text('id').primaryKey(),
    title: text('title').notNull(),

    // Source
    source: text('source').notNull(), // 'manual' | 'playbook' | 'skill' | 'command' | 'automation'
    sourceRef: text('source_ref'),

    // Configuration
    defaultAgentId: text('default_agent_id'),
    defaultRunnerId: text('default_runner_id'),
    vaultId: text('vault_id').notNull(),
    workingDir: text('working_dir'),

    // Queue policy
    queuePolicy: text('queue_policy').notNull().default('queue'), // 'queue' | 'direct'
    priority: integer('priority'),
    queueJobId: text('queue_job_id'),
    enqueuedAt: integer('enqueued_at', { mode: 'number' }),

    // Lifecycle
    status: text('status').notNull(), // 'draft' | 'queued' | 'running' | 'waiting_user' | 'success' | 'error' | 'cancelled'
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
    startedAt: integer('started_at', { mode: 'number' }),
    finishedAt: integer('finished_at', { mode: 'number' }),

    // Context (for session continuity)
    contextId: text('context_id'),

    // Metadata
    archived: integer('archived', { mode: 'boolean' }).default(false),
    tags: text('tags') // JSON array
  },
  (table) => [
    index('session_tasks_vault_idx').on(table.vaultId),
    index('session_tasks_status_idx').on(table.status)
  ]
)

/**
 * SessionRuns 表 - 执行记录
 *
 * 对应 SessionRun 类型，一次 Runner 调用
 */
export const sessionRuns = sqliteTable(
  'session_runs',
  {
    id: text('id').primaryKey(),
    sessionTaskId: text('session_task_id')
      .notNull()
      .references(() => sessionTasks.id, { onDelete: 'cascade' }),

    // Runner snapshot (JSON)
    runnerSnapshot: text('runner_snapshot').notNull(), // JSON: { runnerId, provider, model, version?, params? }

    // Runner context for session continuity
    contextId: text('context_id'),

    // Lifecycle
    status: text('status').notNull(), // 'pending' | 'running' | 'success' | 'error' | 'cancelled'
    startedAt: integer('started_at', { mode: 'number' }),
    finishedAt: integer('finished_at', { mode: 'number' })
  },
  (table) => [index('session_runs_task_idx').on(table.sessionTaskId)]
)

/**
 * SessionTurns 表 - 交互轮次
 *
 * 对应 SessionTurn 类型，一次请求-响应循环
 */
export const sessionTurns = sqliteTable(
  'session_turns',
  {
    id: text('id').primaryKey(),
    sessionTaskId: text('session_task_id')
      .notNull()
      .references(() => sessionTasks.id, { onDelete: 'cascade' }),
    sessionRunId: text('session_run_id')
      .notNull()
      .references(() => sessionRuns.id, { onDelete: 'cascade' }),
    index: integer('index').notNull(),

    // Input (JSON)
    input: text('input').notNull(), // JSON: { content, mentions?, attachments? }

    // Output (JSON)
    output: text('output').notNull(), // JSON: { content, toolCalls?, artifacts? }

    // Trace
    traceId: text('trace_id').notNull(),
    status: text('status').notNull(), // 'pending' | 'running' | 'success' | 'error'

    // Timeline
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
    startedAt: integer('started_at', { mode: 'number' }),
    finishedAt: integer('finished_at', { mode: 'number' }),

    // Error (JSON, optional)
    error: text('error') // JSON: { code, message }
  },
  (table) => [
    index('session_turns_task_idx').on(table.sessionTaskId),
    index('session_turns_run_idx').on(table.sessionRunId),
    index('session_turns_trace_idx').on(table.traceId)
  ]
)

// Export new types
export type SessionTaskRow = typeof sessionTasks.$inferSelect
export type NewSessionTaskRow = typeof sessionTasks.$inferInsert
export type SessionRunRow = typeof sessionRuns.$inferSelect
export type NewSessionRunRow = typeof sessionRuns.$inferInsert
export type SessionTurnRow = typeof sessionTurns.$inferSelect
export type NewSessionTurnRow = typeof sessionTurns.$inferInsert
