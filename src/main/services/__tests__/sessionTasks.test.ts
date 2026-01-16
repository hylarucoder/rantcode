/**
 * SessionTasks Service Tests
 *
 * 服务层测试 - 测试业务逻辑和流程
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { createTestDatabase, type TestDatabase } from '../../db/__tests__/testDb'

// Mock getDatabase
let testDb: TestDatabase

vi.mock('../../db/client', () => ({
  getDatabase: () => testDb.db
}))

// Import after mocking
import {
  createTask,
  submitTask,
  startTask,
  startRun,
  startTurn,
  completeTurn,
  failTurn,
  completeRun,
  failRun,
  completeTask,
  failTask,
  cancelTask,
  archiveTask,
  applyRunnerEvent,
  getSessionTask
} from '../sessionTasks'

describe('SessionTasks Service', () => {
  beforeEach(async () => {
    testDb = await createTestDatabase()
  })

  afterEach(() => {
    testDb.cleanup()
  })

  describe('createTask', () => {
    it('应创建 draft 状态的任务', async () => {
      const task = await createTask({
        title: '测试任务',
        source: 'manual',
        vaultId: 'vault-123'
      })

      expect(task.id).toBeDefined()
      expect(task.title).toBe('测试任务')
      expect(task.source).toBe('manual')
      expect(task.status).toBe('draft')
      expect(task.workspace.vaultId).toBe('vault-123')
    })

    it('应支持可选参数', async () => {
      const task = await createTask({
        title: '带选项的任务',
        source: 'playbook',
        sourceRef: 'playbook-001',
        vaultId: 'vault-123',
        workingDir: '/path/to/work',
        defaultAgentId: 'agent-1',
        defaultRunnerId: 'runner-1',
        queuePolicy: 'direct'
      })

      expect(task.source).toBe('playbook')
      expect(task.sourceRef).toBe('playbook-001')
      expect(task.workspace.workingDir).toBe('/path/to/work')
      expect(task.defaultAgentId).toBe('agent-1')
      expect(task.defaultRunnerId).toBe('runner-1')
      expect(task.queuePolicy).toBe('direct')
    })
  })

  describe('submitTask', () => {
    it('应创建 Run 和 Turn 并将状态改为 queued', async () => {
      const task = await createTask({
        title: '待提交任务',
        source: 'manual',
        vaultId: 'vault-123'
      })

      const {
        task: updatedTask,
        run,
        turn
      } = await submitTask({
        sessionTaskId: task.id,
        input: { content: '执行这个任务' },
        runnerSnapshot: {
          runnerId: 'opencode',
          provider: 'anthropic',
          model: 'claude-3-5-sonnet'
        }
      })

      expect(updatedTask.status).toBe('queued')
      expect(updatedTask.enqueuedAt).toBeDefined()
      expect(run.sessionTaskId).toBe(task.id)
      expect(turn.sessionTaskId).toBe(task.id)
      expect(turn.sessionRunId).toBe(run.id)
      expect(turn.input.content).toBe('执行这个任务')
      expect(turn.index).toBe(0)
    })

    it('多次 submit 应创建递增的 turn index', async () => {
      const task = await createTask({
        title: '多轮任务',
        source: 'manual',
        vaultId: 'vault-123'
      })

      const runnerSnapshot = {
        runnerId: 'opencode',
        provider: 'anthropic',
        model: 'claude-3-5-sonnet'
      }

      const { turn: turn1 } = await submitTask({
        sessionTaskId: task.id,
        input: { content: '第一轮' },
        runnerSnapshot
      })

      const { turn: turn2 } = await submitTask({
        sessionTaskId: task.id,
        input: { content: '第二轮' },
        runnerSnapshot
      })

      expect(turn1.index).toBe(0)
      expect(turn2.index).toBe(1)
    })
  })

  describe('Task Lifecycle', () => {
    it('完整的成功流程: draft → queued → running → success', async () => {
      // 创建任务
      const task = await createTask({
        title: '生命周期测试',
        source: 'manual',
        vaultId: 'vault-123'
      })
      expect(task.status).toBe('draft')

      // 提交任务
      const { run, turn } = await submitTask({
        sessionTaskId: task.id,
        input: { content: '开始' },
        runnerSnapshot: {
          runnerId: 'opencode',
          provider: 'anthropic',
          model: 'claude-3-5-sonnet'
        }
      })

      let current = await getSessionTask(task.id)
      expect(current!.status).toBe('queued')

      // 开始执行
      await startTask(task.id)
      await startRun(run.id)
      await startTurn(turn.id)

      current = await getSessionTask(task.id)
      expect(current!.status).toBe('running')
      expect(current!.startedAt).toBeDefined()

      // 完成
      await completeTurn(turn.id, { content: '完成了' })
      await completeRun(run.id, 'context-123')
      await completeTask(task.id)

      current = await getSessionTask(task.id)
      expect(current!.status).toBe('success')
      expect(current!.finishedAt).toBeDefined()
    })

    it('失败流程: draft → queued → running → error', async () => {
      const task = await createTask({
        title: '失败测试',
        source: 'manual',
        vaultId: 'vault-123'
      })

      const { run, turn } = await submitTask({
        sessionTaskId: task.id,
        input: { content: '开始' },
        runnerSnapshot: {
          runnerId: 'opencode',
          provider: 'anthropic',
          model: 'claude-3-5-sonnet'
        }
      })

      await startTask(task.id)
      await startRun(run.id)
      await startTurn(turn.id)

      // 失败
      await failTurn(turn.id, { code: 'TIMEOUT', message: '超时了' })
      await failRun(run.id)
      await failTask(task.id)

      const current = await getSessionTask(task.id)
      expect(current!.status).toBe('error')
    })

    it('取消任务', async () => {
      const task = await createTask({
        title: '待取消任务',
        source: 'manual',
        vaultId: 'vault-123'
      })

      await cancelTask(task.id)

      const current = await getSessionTask(task.id)
      expect(current!.status).toBe('cancelled')
      expect(current!.finishedAt).toBeDefined()
    })

    it('归档任务', async () => {
      const task = await createTask({
        title: '待归档任务',
        source: 'manual',
        vaultId: 'vault-123'
      })

      await archiveTask(task.id)

      const current = await getSessionTask(task.id)
      expect(current!.archived).toBe(true)
    })
  })

  describe('applyRunnerEvent', () => {
    // Helper to create a valid RunnerEvent with base fields
    function createEventBase(turnId: string, runId: string) {
      return {
        id: `event-${Date.now()}`,
        sessionRunId: runId,
        sessionTurnId: turnId,
        createdAt: Date.now()
      }
    }

    it('text_delta 应追加内容', async () => {
      const task = await createTask({
        title: '事件测试',
        source: 'manual',
        vaultId: 'vault-123'
      })

      const { run, turn } = await submitTask({
        sessionTaskId: task.id,
        input: { content: '开始' },
        runnerSnapshot: {
          runnerId: 'opencode',
          provider: 'anthropic',
          model: 'claude-3-5-sonnet'
        }
      })

      const output1 = await applyRunnerEvent(
        turn.id,
        {
          ...createEventBase(turn.id, run.id),
          type: 'text_delta',
          delta: 'Hello '
        },
        { content: '' }
      )
      expect(output1.content).toBe('Hello ')

      const output2 = await applyRunnerEvent(
        turn.id,
        {
          ...createEventBase(turn.id, run.id),
          type: 'text_delta',
          delta: 'World!'
        },
        output1
      )
      expect(output2.content).toBe('Hello World!')
    })

    it('thinking_delta 应追加思考内容', async () => {
      const task = await createTask({
        title: '思考事件测试',
        source: 'manual',
        vaultId: 'vault-123'
      })

      const { run, turn } = await submitTask({
        sessionTaskId: task.id,
        input: { content: '开始' },
        runnerSnapshot: {
          runnerId: 'opencode',
          provider: 'anthropic',
          model: 'claude-3-5-sonnet'
        }
      })

      const output = await applyRunnerEvent(
        turn.id,
        {
          ...createEventBase(turn.id, run.id),
          type: 'thinking_delta',
          delta: '思考中'
        },
        { content: '' }
      )

      expect(output.thinking).toBe('思考中')
    })

    it('tool_call 应添加到 toolCalls 数组', async () => {
      const task = await createTask({
        title: '工具调用测试',
        source: 'manual',
        vaultId: 'vault-123'
      })

      const { run, turn } = await submitTask({
        sessionTaskId: task.id,
        input: { content: '开始' },
        runnerSnapshot: {
          runnerId: 'opencode',
          provider: 'anthropic',
          model: 'claude-3-5-sonnet'
        }
      })

      const output = await applyRunnerEvent(
        turn.id,
        {
          ...createEventBase(turn.id, run.id),
          type: 'tool_call',
          toolName: 'read_file',
          input: { path: '/test.txt' },
          output: { content: 'file content' }
        },
        { content: '' }
      )

      expect(output.toolCalls).toHaveLength(1)
      expect(output.toolCalls![0].toolName).toBe('read_file')
      expect(output.toolCalls![0].output).toEqual({ content: 'file content' })
    })

    it('artifact 应添加到 artifacts 数组', async () => {
      const task = await createTask({
        title: 'artifact 测试',
        source: 'manual',
        vaultId: 'vault-123'
      })

      const { run, turn } = await submitTask({
        sessionTaskId: task.id,
        input: { content: '开始' },
        runnerSnapshot: {
          runnerId: 'opencode',
          provider: 'anthropic',
          model: 'claude-3-5-sonnet'
        }
      })

      const output = await applyRunnerEvent(
        turn.id,
        {
          ...createEventBase(turn.id, run.id),
          type: 'artifact',
          kind: 'file',
          path: '/created.txt',
          preview: 'File created'
        },
        { content: '' }
      )

      expect(output.artifacts).toHaveLength(1)
      expect(output.artifacts![0].kind).toBe('file')
      expect(output.artifacts![0].path).toBe('/created.txt')
    })
  })
})
