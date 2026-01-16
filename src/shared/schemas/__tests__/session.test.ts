/**
 * Unit tests for session schemas
 */

import { describe, it, expect } from 'vitest'
import {
  SessionTaskSchema,
  SessionRunSchema,
  SessionTurnSchema,
  RunnerEventSchema,
  SessionTaskSourceSchema,
  SessionTaskStatusSchema,
  SessionRunStatusSchema,
  SessionTurnStatusSchema,
  createSessionTask,
  createSessionRun,
  createSessionTurn,
  safeParseSessionTask,
  safeParseSessionRun,
  safeParseSessionTurn,
  safeParseRunnerEvent
} from '../session'

describe('SessionTask schemas', () => {
  describe('SessionTaskSourceSchema', () => {
    it('accepts valid sources', () => {
      expect(SessionTaskSourceSchema.parse('manual')).toBe('manual')
      expect(SessionTaskSourceSchema.parse('playbook')).toBe('playbook')
      expect(SessionTaskSourceSchema.parse('skill')).toBe('skill')
      expect(SessionTaskSourceSchema.parse('command')).toBe('command')
      expect(SessionTaskSourceSchema.parse('automation')).toBe('automation')
    })

    it('rejects invalid sources', () => {
      expect(() => SessionTaskSourceSchema.parse('invalid')).toThrowError(/.+/)
    })
  })

  describe('SessionTaskStatusSchema', () => {
    it('accepts valid statuses', () => {
      const statuses = [
        'draft',
        'queued',
        'running',
        'waiting_user',
        'success',
        'error',
        'cancelled'
      ]
      for (const status of statuses) {
        expect(SessionTaskStatusSchema.parse(status)).toBe(status)
      }
    })

    it('rejects invalid statuses', () => {
      expect(() => SessionTaskStatusSchema.parse('invalid')).toThrowError(/.+/)
    })
  })

  describe('SessionRunStatusSchema', () => {
    it('accepts valid statuses', () => {
      const statuses = ['pending', 'running', 'success', 'error', 'cancelled']
      for (const status of statuses) {
        expect(SessionRunStatusSchema.parse(status)).toBe(status)
      }
    })
  })

  describe('SessionTurnStatusSchema', () => {
    it('accepts valid statuses', () => {
      const statuses = ['pending', 'running', 'success', 'error']
      for (const status of statuses) {
        expect(SessionTurnStatusSchema.parse(status)).toBe(status)
      }
    })
  })
})

describe('SessionTask entity schema', () => {
  const validSessionTask = {
    id: '123',
    title: 'Test Task',
    source: 'manual',
    workspace: { vaultId: 'vault-1' },
    status: 'draft',
    createdAt: Date.now(),
    queuePolicy: 'queue'
  }

  it('parses valid session task', () => {
    const result = SessionTaskSchema.safeParse(validSessionTask)
    expect(result.success).toBe(true)
  })

  it('fails on missing required fields', () => {
    const result = SessionTaskSchema.safeParse({ id: '123' })
    expect(result.success).toBe(false)
  })

  it('accepts optional fields', () => {
    const taskWithOptional = {
      ...validSessionTask,
      sourceRef: 'playbook-123',
      defaultAgentId: 'agent-1',
      tags: ['test', 'demo']
    }
    const result = SessionTaskSchema.safeParse(taskWithOptional)
    expect(result.success).toBe(true)
  })
})

describe('SessionRun entity schema', () => {
  const validSessionRun = {
    id: 'run-1',
    sessionTaskId: 'task-1',
    runnerSnapshot: {
      runnerId: 'claude-code',
      provider: 'anthropic',
      model: 'claude-3-sonnet'
    },
    status: 'pending'
  }

  it('parses valid session run', () => {
    const result = SessionRunSchema.safeParse(validSessionRun)
    expect(result.success).toBe(true)
  })

  it('fails on invalid status', () => {
    const result = SessionRunSchema.safeParse({
      ...validSessionRun,
      status: 'invalid'
    })
    expect(result.success).toBe(false)
  })
})

describe('SessionTurn entity schema', () => {
  const validSessionTurn = {
    id: 'turn-1',
    sessionTaskId: 'task-1',
    sessionRunId: 'run-1',
    index: 0,
    input: { content: 'Hello' },
    output: { content: 'Hi there!' },
    traceId: 'trace-1',
    status: 'success',
    createdAt: Date.now()
  }

  it('parses valid session turn', () => {
    const result = SessionTurnSchema.safeParse(validSessionTurn)
    expect(result.success).toBe(true)
  })

  it('accepts mentions and attachments', () => {
    const turnWithMentions = {
      ...validSessionTurn,
      input: {
        content: 'Check @file',
        mentions: [{ type: 'file', value: '/path/to/file.ts' }]
      }
    }
    const result = SessionTurnSchema.safeParse(turnWithMentions)
    expect(result.success).toBe(true)
  })
})

describe('RunnerEvent schema', () => {
  it('parses text_delta event', () => {
    const event = {
      id: 'evt-1',
      sessionRunId: 'run-1',
      sessionTurnId: 'turn-1',
      createdAt: Date.now(),
      type: 'text_delta',
      delta: 'Hello '
    }
    const result = RunnerEventSchema.safeParse(event)
    expect(result.success).toBe(true)
  })

  it('parses tool_call event', () => {
    const event = {
      id: 'evt-2',
      sessionRunId: 'run-1',
      sessionTurnId: 'turn-1',
      createdAt: Date.now(),
      type: 'tool_call',
      toolName: 'read_file',
      input: { path: '/test.txt' }
    }
    const result = RunnerEventSchema.safeParse(event)
    expect(result.success).toBe(true)
  })

  it('parses thinking_delta event', () => {
    const event = {
      id: 'evt-3',
      sessionRunId: 'run-1',
      sessionTurnId: 'turn-1',
      createdAt: Date.now(),
      type: 'thinking_delta',
      delta: '思考中...'
    }
    const result = RunnerEventSchema.safeParse(event)
    expect(result.success).toBe(true)
  })

  it('parses error event', () => {
    const event = {
      id: 'evt-4',
      sessionRunId: 'run-1',
      sessionTurnId: 'turn-1',
      createdAt: Date.now(),
      type: 'error',
      code: 'TIMEOUT',
      message: 'Request timed out'
    }
    const result = RunnerEventSchema.safeParse(event)
    expect(result.success).toBe(true)
  })
})

describe('Factory functions', () => {
  describe('createSessionTask', () => {
    it('creates a task with defaults', () => {
      const task = createSessionTask({
        title: 'My Task',
        source: 'manual',
        workspace: { vaultId: 'v1' }
      })

      expect(task.id).toBeDefined()
      expect(task.title).toBe('My Task')
      expect(task.source).toBe('manual')
      expect(task.status).toBe('draft')
      expect(task.queuePolicy).toBe('queue')
      expect(task.createdAt).toBeGreaterThan(0)
    })
  })

  describe('createSessionRun', () => {
    it('creates a run with defaults', () => {
      const run = createSessionRun({
        sessionTaskId: 'task-1',
        runnerSnapshot: {
          runnerId: 'claude-code',
          provider: 'anthropic',
          model: 'claude-3-sonnet'
        }
      })

      expect(run.id).toBeDefined()
      expect(run.status).toBe('pending')
    })
  })

  describe('createSessionTurn', () => {
    it('creates a turn with defaults', () => {
      const turn = createSessionTurn({
        sessionTaskId: 'task-1',
        sessionRunId: 'run-1',
        index: 0,
        input: { content: 'Hello!' }
      })

      expect(turn.id).toBeDefined()
      expect(turn.traceId).toBeDefined()
      expect(turn.status).toBe('pending')
      expect(turn.output.content).toBe('')
    })
  })
})

describe('Safe parse functions', () => {
  it('safeParseSessionTask returns null for invalid data', () => {
    expect(safeParseSessionTask({ invalid: true })).toBeNull()
  })

  it('safeParseSessionRun returns null for invalid data', () => {
    expect(safeParseSessionRun({})).toBeNull()
  })

  it('safeParseSessionTurn returns null for invalid data', () => {
    expect(safeParseSessionTurn('not an object')).toBeNull()
  })

  it('safeParseRunnerEvent returns null for invalid data', () => {
    expect(safeParseRunnerEvent({ type: 'unknown' })).toBeNull()
  })
})
