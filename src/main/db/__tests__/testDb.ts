/**
 * Test Database Utilities
 *
 * 提供 in-memory SQLite 数据库用于单元测试和集成测试
 */

import { createClient, type Client } from '@libsql/client'
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql'

import * as schema from '../schema'

export interface TestDatabase {
  db: LibSQLDatabase<typeof schema>
  client: Client
  cleanup: () => void
}

/**
 * 创建所有表的 SQL 语句数组（按依赖顺序）
 */
const CREATE_TABLES_STATEMENTS: string[] = [
  // sessions (legacy) - 父表需要先创建
  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY NOT NULL,
    project_id TEXT NOT NULL,
    title TEXT NOT NULL,
    runner_contexts TEXT,
    archived INTEGER DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS sessions_vault_idx ON sessions (project_id)`,

  // messages (legacy) - 依赖 sessions
  `CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY NOT NULL,
    session_id TEXT NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    trace_id TEXT,
    status TEXT,
    logs TEXT,
    output TEXT,
    error_message TEXT,
    started_at INTEGER,
    runner TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS messages_session_idx ON messages (session_id)`,

  // session_tasks - 父表
  `CREATE TABLE IF NOT EXISTS session_tasks (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    source TEXT NOT NULL,
    source_ref TEXT,
    default_agent_id TEXT,
    default_runner_id TEXT,
    vault_id TEXT NOT NULL,
    working_dir TEXT,
    queue_policy TEXT DEFAULT 'queue' NOT NULL,
    priority INTEGER,
    queue_job_id TEXT,
    enqueued_at INTEGER,
    status TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    started_at INTEGER,
    finished_at INTEGER,
    context_id TEXT,
    archived INTEGER DEFAULT 0,
    tags TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS session_tasks_vault_idx ON session_tasks (vault_id)`,
  `CREATE INDEX IF NOT EXISTS session_tasks_status_idx ON session_tasks (status)`,

  // session_runs - 依赖 session_tasks
  `CREATE TABLE IF NOT EXISTS session_runs (
    id TEXT PRIMARY KEY NOT NULL,
    session_task_id TEXT NOT NULL,
    runner_snapshot TEXT NOT NULL,
    context_id TEXT,
    status TEXT NOT NULL,
    started_at INTEGER,
    finished_at INTEGER,
    FOREIGN KEY (session_task_id) REFERENCES session_tasks(id) ON DELETE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS session_runs_task_idx ON session_runs (session_task_id)`,

  // session_turns - 依赖 session_tasks 和 session_runs
  `CREATE TABLE IF NOT EXISTS session_turns (
    id TEXT PRIMARY KEY NOT NULL,
    session_task_id TEXT NOT NULL,
    session_run_id TEXT NOT NULL,
    "index" INTEGER NOT NULL,
    input TEXT NOT NULL,
    output TEXT NOT NULL,
    trace_id TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    started_at INTEGER,
    finished_at INTEGER,
    error TEXT,
    FOREIGN KEY (session_task_id) REFERENCES session_tasks(id) ON DELETE CASCADE,
    FOREIGN KEY (session_run_id) REFERENCES session_runs(id) ON DELETE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS session_turns_task_idx ON session_turns (session_task_id)`,
  `CREATE INDEX IF NOT EXISTS session_turns_run_idx ON session_turns (session_run_id)`,
  `CREATE INDEX IF NOT EXISTS session_turns_trace_idx ON session_turns (trace_id)`
]

/**
 * 创建 in-memory 测试数据库
 *
 * @example
 * ```ts
 * let testDb: TestDatabase
 *
 * beforeEach(async () => {
 *   testDb = await createTestDatabase()
 * })
 *
 * afterEach(() => {
 *   testDb.cleanup()
 * })
 * ```
 */
export async function createTestDatabase(): Promise<TestDatabase> {
  const client = createClient({ url: ':memory:' })

  // 启用外键约束
  await client.execute('PRAGMA foreign_keys = ON')

  // 创建所有表
  for (const statement of CREATE_TABLES_STATEMENTS) {
    await client.execute(statement)
  }

  const db = drizzle(client, { schema })

  return {
    db,
    client,
    cleanup: () => {
      client.close()
    }
  }
}

/**
 * 清空所有表数据（保留表结构）
 */
export async function clearAllTables(client: Client): Promise<void> {
  // 禁用外键检查以允许清空有依赖的表
  await client.execute('PRAGMA foreign_keys = OFF')

  await client.execute('DELETE FROM session_turns')
  await client.execute('DELETE FROM session_runs')
  await client.execute('DELETE FROM session_tasks')
  await client.execute('DELETE FROM messages')
  await client.execute('DELETE FROM sessions')

  await client.execute('PRAGMA foreign_keys = ON')
}
