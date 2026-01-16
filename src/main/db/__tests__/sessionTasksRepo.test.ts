/**
 * SessionTasksRepo Tests
 *
 * 使用 in-memory SQLite 测试数据库操作
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { createTestDatabase, type TestDatabase } from './testDb'

// Mock getDatabase 以使用测试数据库
let testDb: TestDatabase

vi.mock('../client', () => ({
  getDatabase: () => testDb.db
}))

// 在 mock 之后导入被测试模块
import {
  createSessionTask,
  getSessionTask,
  listSessionTasks,
  updateSessionTask,
  deleteSessionTask,
  createSessionRun,
  updateSessionRun,
  getSessionRuns,
  createSessionTurn,
  updateSessionTurn,
  getSessionTurns,
  getSessionTurnByTraceId,
  cleanupStaleSessionTasks
} from '../repositories/sessionTasksRepo'
import type { SessionTask, SessionRun, SessionTurn } from '@shared/schemas/session'

// ============================================================================
// Test Fixtures
// ============================================================================

function createMockSessionTask(
  overrides: Partial<SessionTask> = {}
): Omit<SessionTask, 'runs' | 'turns'> {
  return {
    id: `task-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    title: 'Test Task',
    source: 'manual',
    workspace: {
      vaultId: 'vault-123'
    },
    queuePolicy: 'queue',
    status: 'draft',
    createdAt: Date.now(),
    archived: false,
    ...overrides
  }
}

function createMockSessionRun(
  sessionTaskId: string,
  overrides: Partial<SessionRun> = {}
): SessionRun {
  return {
    id: `run-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    sessionTaskId,
    runnerSnapshot: {
      runnerId: 'opencode',
      provider: 'anthropic',
      model: 'claude-3-5-sonnet'
    },
    status: 'pending',
    ...overrides
  }
}

function createMockSessionTurn(
  sessionTaskId: string,
  sessionRunId: string,
  index: number,
  overrides: Partial<SessionTurn> = {}
): SessionTurn {
  return {
    id: `turn-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    sessionTaskId,
    sessionRunId,
    index,
    input: { content: 'Test input' },
    output: { content: '' },
    traceId: `trace-${Date.now()}`,
    status: 'pending',
    createdAt: Date.now(),
    ...overrides
  }
}

// ============================================================================
// Tests
// ============================================================================

describe('SessionTasksRepo', () => {
  beforeEach(async () => {
    testDb = await createTestDatabase()
  })

  afterEach(() => {
    testDb.cleanup()
  })

  // --------------------------------------------------------------------------
  // SessionTask CRUD
  // --------------------------------------------------------------------------

  describe('createSessionTask', () => {
    it('应正确创建并返回 SessionTask', async () => {
      const task = createMockSessionTask({ title: '创建测试任务' })

      const result = await createSessionTask(task)

      expect(result.id).toBe(task.id)
      expect(result.title).toBe('创建测试任务')
      expect(result.status).toBe('draft')
      expect(result.runs).toEqual([])
      expect(result.turns).toEqual([])
    })

    it('应正确存储所有字段', async () => {
      const task = createMockSessionTask({
        title: '完整字段任务',
        source: 'playbook',
        sourceRef: 'playbook-001',
        defaultAgentId: 'agent-1',
        defaultRunnerId: 'runner-1',
        workspace: { vaultId: 'vault-abc', workingDir: '/path/to/dir' },
        queuePolicy: 'direct',
        priority: 10,
        tags: ['tag1', 'tag2']
      })

      await createSessionTask(task)
      const retrieved = await getSessionTask(task.id)

      expect(retrieved).not.toBeNull()
      expect(retrieved!.title).toBe('完整字段任务')
      expect(retrieved!.source).toBe('playbook')
      expect(retrieved!.sourceRef).toBe('playbook-001')
      expect(retrieved!.defaultAgentId).toBe('agent-1')
      expect(retrieved!.defaultRunnerId).toBe('runner-1')
      expect(retrieved!.workspace.vaultId).toBe('vault-abc')
      expect(retrieved!.workspace.workingDir).toBe('/path/to/dir')
      expect(retrieved!.queuePolicy).toBe('direct')
      expect(retrieved!.priority).toBe(10)
      expect(retrieved!.tags).toEqual(['tag1', 'tag2'])
    })
  })

  describe('getSessionTask', () => {
    it('存在的任务应返回正确数据', async () => {
      const task = createMockSessionTask()
      await createSessionTask(task)

      const result = await getSessionTask(task.id)

      expect(result).not.toBeNull()
      expect(result!.id).toBe(task.id)
    })

    it('不存在的任务应返回 null', async () => {
      const result = await getSessionTask('non-existent-id')

      expect(result).toBeNull()
    })

    it('includeRuns 应包含关联的 Runs', async () => {
      const task = createMockSessionTask()
      await createSessionTask(task)

      const run = createMockSessionRun(task.id)
      await createSessionRun(run)

      const result = await getSessionTask(task.id, { includeRuns: true })

      expect(result!.runs).toHaveLength(1)
      expect(result!.runs![0].id).toBe(run.id)
    })

    it('includeTurns 应包含关联的 Turns', async () => {
      const task = createMockSessionTask()
      await createSessionTask(task)

      const run = createMockSessionRun(task.id)
      await createSessionRun(run)

      const turn = createMockSessionTurn(task.id, run.id, 0)
      await createSessionTurn(turn)

      const result = await getSessionTask(task.id, { includeTurns: true })

      expect(result!.turns).toHaveLength(1)
      expect(result!.turns![0].id).toBe(turn.id)
    })
  })

  describe('listSessionTasks', () => {
    it('应按 vaultId 过滤任务', async () => {
      await createSessionTask(createMockSessionTask({ workspace: { vaultId: 'vault-a' } }))
      await createSessionTask(createMockSessionTask({ workspace: { vaultId: 'vault-a' } }))
      await createSessionTask(createMockSessionTask({ workspace: { vaultId: 'vault-b' } }))

      const result = await listSessionTasks('vault-a')

      expect(result).toHaveLength(2)
      result.forEach((task) => {
        expect(task.workspace.vaultId).toBe('vault-a')
      })
    })

    it('默认应排除已归档任务', async () => {
      await createSessionTask(
        createMockSessionTask({ workspace: { vaultId: 'vault-1' }, archived: false })
      )
      await createSessionTask(
        createMockSessionTask({ workspace: { vaultId: 'vault-1' }, archived: true })
      )

      const result = await listSessionTasks('vault-1')

      expect(result).toHaveLength(1)
      expect(result[0].archived).toBe(false)
    })

    it('includeArchived 应包含已归档任务', async () => {
      await createSessionTask(
        createMockSessionTask({ workspace: { vaultId: 'vault-1' }, archived: false })
      )
      await createSessionTask(
        createMockSessionTask({ workspace: { vaultId: 'vault-1' }, archived: true })
      )

      const result = await listSessionTasks('vault-1', { includeArchived: true })

      expect(result).toHaveLength(2)
    })

    it('status 过滤应只返回匹配状态的任务', async () => {
      await createSessionTask(
        createMockSessionTask({ workspace: { vaultId: 'vault-1' }, status: 'draft' })
      )
      await createSessionTask(
        createMockSessionTask({ workspace: { vaultId: 'vault-1' }, status: 'running' })
      )
      await createSessionTask(
        createMockSessionTask({ workspace: { vaultId: 'vault-1' }, status: 'success' })
      )

      const result = await listSessionTasks('vault-1', { status: 'running' })

      expect(result).toHaveLength(1)
      expect(result[0].status).toBe('running')
    })

    it('应按 createdAt 降序排序', async () => {
      const now = Date.now()
      await createSessionTask(
        createMockSessionTask({ workspace: { vaultId: 'vault-1' }, createdAt: now - 1000 })
      )
      await createSessionTask(
        createMockSessionTask({ workspace: { vaultId: 'vault-1' }, createdAt: now })
      )
      await createSessionTask(
        createMockSessionTask({ workspace: { vaultId: 'vault-1' }, createdAt: now - 2000 })
      )

      const result = await listSessionTasks('vault-1')

      expect(result[0].createdAt).toBe(now)
      expect(result[1].createdAt).toBe(now - 1000)
      expect(result[2].createdAt).toBe(now - 2000)
    })
  })

  describe('updateSessionTask', () => {
    it('应正确更新单个字段', async () => {
      const task = createMockSessionTask({ title: 'Original Title' })
      await createSessionTask(task)

      await updateSessionTask(task.id, { title: 'Updated Title' })
      const result = await getSessionTask(task.id)

      expect(result!.title).toBe('Updated Title')
    })

    it('应正确更新状态相关字段', async () => {
      const task = createMockSessionTask({ status: 'draft' })
      await createSessionTask(task)

      const now = Date.now()
      await updateSessionTask(task.id, {
        status: 'running',
        startedAt: now
      })
      const result = await getSessionTask(task.id)

      expect(result!.status).toBe('running')
      expect(result!.startedAt).toBe(now)
    })

    it('应正确更新 tags', async () => {
      const task = createMockSessionTask({ tags: ['old-tag'] })
      await createSessionTask(task)

      await updateSessionTask(task.id, { tags: ['new-tag-1', 'new-tag-2'] })
      const result = await getSessionTask(task.id)

      expect(result!.tags).toEqual(['new-tag-1', 'new-tag-2'])
    })

    it('空 patch 不应报错', async () => {
      const task = createMockSessionTask()
      await createSessionTask(task)

      await expect(updateSessionTask(task.id, {})).resolves.not.toThrow()
    })
  })

  describe('deleteSessionTask', () => {
    it('应删除任务', async () => {
      const task = createMockSessionTask()
      await createSessionTask(task)

      await deleteSessionTask(task.id)
      const result = await getSessionTask(task.id)

      expect(result).toBeNull()
    })

    it('应级联删除关联的 Runs 和 Turns', async () => {
      const task = createMockSessionTask()
      await createSessionTask(task)

      const run = createMockSessionRun(task.id)
      await createSessionRun(run)

      const turn = createMockSessionTurn(task.id, run.id, 0)
      await createSessionTurn(turn)

      await deleteSessionTask(task.id)

      const runs = await getSessionRuns(task.id)
      const turns = await getSessionTurns(task.id)

      expect(runs).toHaveLength(0)
      expect(turns).toHaveLength(0)
    })
  })

  // --------------------------------------------------------------------------
  // SessionRun Operations
  // --------------------------------------------------------------------------

  describe('SessionRun Operations', () => {
    it('createSessionRun 应正确创建 Run', async () => {
      const task = createMockSessionTask()
      await createSessionTask(task)

      const run = createMockSessionRun(task.id)
      const result = await createSessionRun(run)

      expect(result.id).toBe(run.id)
      expect(result.sessionTaskId).toBe(task.id)
      expect(result.runnerSnapshot.runnerId).toBe('opencode')
    })

    it('updateSessionRun 应正确更新字段', async () => {
      const task = createMockSessionTask()
      await createSessionTask(task)

      const run = createMockSessionRun(task.id, { status: 'pending' })
      await createSessionRun(run)

      const now = Date.now()
      await updateSessionRun(run.id, { status: 'running', startedAt: now })

      const runs = await getSessionRuns(task.id)
      expect(runs[0].status).toBe('running')
      expect(runs[0].startedAt).toBe(now)
    })

    it('getSessionRuns 应返回任务的所有 Runs', async () => {
      const task = createMockSessionTask()
      await createSessionTask(task)

      await createSessionRun(createMockSessionRun(task.id))
      await createSessionRun(createMockSessionRun(task.id))

      const runs = await getSessionRuns(task.id)

      expect(runs).toHaveLength(2)
    })
  })

  // --------------------------------------------------------------------------
  // SessionTurn Operations
  // --------------------------------------------------------------------------

  describe('SessionTurn Operations', () => {
    it('createSessionTurn 应正确创建 Turn', async () => {
      const task = createMockSessionTask()
      await createSessionTask(task)
      const run = createMockSessionRun(task.id)
      await createSessionRun(run)

      const turn = createMockSessionTurn(task.id, run.id, 0, {
        input: { content: 'Hello' },
        output: { content: 'World' }
      })
      const result = await createSessionTurn(turn)

      expect(result.id).toBe(turn.id)
      expect(result.input.content).toBe('Hello')
      expect(result.output.content).toBe('World')
    })

    it('updateSessionTurn 应正确更新字段', async () => {
      const task = createMockSessionTask()
      await createSessionTask(task)
      const run = createMockSessionRun(task.id)
      await createSessionRun(run)
      const turn = createMockSessionTurn(task.id, run.id, 0, { status: 'pending' })
      await createSessionTurn(turn)

      const now = Date.now()
      await updateSessionTurn(turn.id, {
        status: 'success',
        output: { content: 'Response content' },
        finishedAt: now
      })

      const turns = await getSessionTurns(task.id)
      expect(turns[0].status).toBe('success')
      expect(turns[0].output.content).toBe('Response content')
      expect(turns[0].finishedAt).toBe(now)
    })

    it('getSessionTurns 应按 index 排序', async () => {
      const task = createMockSessionTask()
      await createSessionTask(task)
      const run = createMockSessionRun(task.id)
      await createSessionRun(run)

      await createSessionTurn(createMockSessionTurn(task.id, run.id, 2))
      await createSessionTurn(createMockSessionTurn(task.id, run.id, 0))
      await createSessionTurn(createMockSessionTurn(task.id, run.id, 1))

      const turns = await getSessionTurns(task.id)

      expect(turns[0].index).toBe(0)
      expect(turns[1].index).toBe(1)
      expect(turns[2].index).toBe(2)
    })

    it('getSessionTurnByTraceId 应正确查询', async () => {
      const task = createMockSessionTask()
      await createSessionTask(task)
      const run = createMockSessionRun(task.id)
      await createSessionRun(run)
      const turn = createMockSessionTurn(task.id, run.id, 0, { traceId: 'unique-trace-id' })
      await createSessionTurn(turn)

      const result = await getSessionTurnByTraceId('unique-trace-id')

      expect(result).not.toBeNull()
      expect(result!.id).toBe(turn.id)
    })

    it('getSessionTurnByTraceId 不存在时返回 null', async () => {
      const result = await getSessionTurnByTraceId('non-existent-trace')

      expect(result).toBeNull()
    })
  })

  // --------------------------------------------------------------------------
  // Cleanup Operations
  // --------------------------------------------------------------------------

  describe('cleanupStaleSessionTasks', () => {
    it('应将运行中的任务标记为 error', async () => {
      const task = createMockSessionTask({ workspace: { vaultId: 'vault-1' }, status: 'running' })
      await createSessionTask(task)

      const count = await cleanupStaleSessionTasks()

      expect(count).toBe(1)

      const result = await getSessionTask(task.id)
      expect(result!.status).toBe('error')
      expect(result!.finishedAt).toBeDefined()
    })

    it('应清理多个运行中的任务', async () => {
      await createSessionTask(
        createMockSessionTask({ workspace: { vaultId: 'vault-1' }, status: 'running' })
      )
      await createSessionTask(
        createMockSessionTask({ workspace: { vaultId: 'vault-1' }, status: 'running' })
      )
      await createSessionTask(
        createMockSessionTask({ workspace: { vaultId: 'vault-1' }, status: 'success' })
      )

      const count = await cleanupStaleSessionTasks()

      expect(count).toBe(2)
    })

    it('应同时清理运行中的 Turns', async () => {
      const task = createMockSessionTask({ workspace: { vaultId: 'vault-1' }, status: 'running' })
      await createSessionTask(task)
      const run = createMockSessionRun(task.id)
      await createSessionRun(run)
      const turn = createMockSessionTurn(task.id, run.id, 0, { status: 'running' })
      await createSessionTurn(turn)

      await cleanupStaleSessionTasks()

      const turns = await getSessionTurns(task.id)
      expect(turns[0].status).toBe('error')
      expect(turns[0].error).toBeDefined()
      expect(turns[0].error!.code).toBe('INTERRUPTED')
    })

    it('无运行中任务时应返回 0', async () => {
      await createSessionTask(
        createMockSessionTask({ workspace: { vaultId: 'vault-1' }, status: 'success' })
      )

      const count = await cleanupStaleSessionTasks()

      expect(count).toBe(0)
    })
  })
})
