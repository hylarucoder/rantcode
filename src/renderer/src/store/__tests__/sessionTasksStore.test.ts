import { beforeEach, describe, expect, it } from 'vitest'
import {
  selectActiveSessionTaskId,
  selectIsTurnStreaming,
  selectStreamingOutput,
  selectStreamingTurnId,
  useSessionTaskStore
} from '../sessionTasksStore'
import type { RunnerEvent } from '@shared/schemas/session'

const vaultId = 'vault-1'
const taskId = 'task-1'
const turnId = 'turn-1'
const traceId = 'trace-1'

beforeEach(() => {
  useSessionTaskStore.setState({ vaults: {} })
})

describe('useSessionTaskStore', () => {
  it('initializes vault state', () => {
    useSessionTaskStore.getState().ensure(vaultId)
    const vault = useSessionTaskStore.getState().vaults[vaultId]
    expect(vault?.activeSessionTaskId).toBeNull()
    expect(vault?.streamingTurnId).toBeNull()
    expect(vault?.streamingOutput).toBeNull()
  })

  it('sets active session task id', () => {
    useSessionTaskStore.getState().ensure(vaultId)
    useSessionTaskStore.getState().setActiveSessionTaskId(vaultId, taskId)
    const selected = selectActiveSessionTaskId(vaultId)(useSessionTaskStore.getState())
    expect(selected).toBe(taskId)
  })

  it('starts streaming and updates selectors', () => {
    useSessionTaskStore.getState().ensure(vaultId)
    useSessionTaskStore.getState().startStreaming(vaultId, turnId, traceId, taskId)
    const vault = useSessionTaskStore.getState().vaults[vaultId]
    expect(vault?.streamingTurnId).toBe(turnId)
    expect(vault?.streamingOutput?.content).toBe('')
    expect(vault?.traceIndex[traceId]).toEqual({ taskId, turnId })
    expect(selectStreamingTurnId(vaultId)(useSessionTaskStore.getState())).toBe(turnId)
    expect(selectIsTurnStreaming(vaultId, turnId)(useSessionTaskStore.getState())).toBe(true)
  })

  it('ignores runner events without streaming output', () => {
    useSessionTaskStore.getState().ensure(vaultId)
    const event: RunnerEvent = {
      id: 'e1',
      sessionRunId: 'run-1',
      sessionTurnId: turnId,
      createdAt: 1,
      type: 'text_delta',
      delta: 'hi'
    }
    useSessionTaskStore.getState().applyRunnerEvent(vaultId, event)
    const output = selectStreamingOutput(vaultId)(useSessionTaskStore.getState())
    expect(output).toBeNull()
  })

  it('applies streaming runner events', () => {
    useSessionTaskStore.getState().ensure(vaultId)
    useSessionTaskStore.getState().startStreaming(vaultId, turnId, traceId, taskId)

    const base = {
      id: 'e1',
      sessionRunId: 'run-1',
      sessionTurnId: turnId,
      createdAt: 1
    }

    useSessionTaskStore.getState().applyRunnerEvent(vaultId, {
      ...base,
      type: 'text_delta',
      delta: 'hi'
    })
    useSessionTaskStore.getState().applyRunnerEvent(vaultId, {
      ...base,
      type: 'text_replace',
      text: 'final'
    })
    useSessionTaskStore.getState().applyRunnerEvent(vaultId, {
      ...base,
      type: 'thinking_replace',
      text: 'thinking...'
    })
    useSessionTaskStore.getState().applyRunnerEvent(vaultId, {
      ...base,
      type: 'tool_call',
      toolName: 'search',
      input: { q: 'test' },
      output: { ok: true }
    })
    useSessionTaskStore.getState().applyRunnerEvent(vaultId, {
      ...base,
      type: 'artifact',
      kind: 'file',
      path: '/tmp/result.txt',
      preview: 'preview'
    })

    const output = selectStreamingOutput(vaultId)(useSessionTaskStore.getState())
    expect(output?.content).toBe('final')
    expect(output?.thinking).toBe('thinking...')
    expect(output?.toolCalls?.[0]?.toolName).toBe('search')
    expect(output?.artifacts?.[0]?.path).toBe('/tmp/result.txt')
  })

  it('stops streaming and clears transient output', () => {
    useSessionTaskStore.getState().ensure(vaultId)
    useSessionTaskStore.getState().startStreaming(vaultId, turnId, traceId, taskId)
    useSessionTaskStore.getState().stopStreaming(vaultId)
    const vault = useSessionTaskStore.getState().vaults[vaultId]
    expect(vault?.streamingTurnId).toBeNull()
    expect(vault?.streamingOutput).toBeNull()
  })

  it('manages trace index', () => {
    useSessionTaskStore.getState().ensure(vaultId)
    useSessionTaskStore.getState().updateTraceIndex(vaultId, 'trace-1', {
      taskId: 'task-1',
      turnId: 'turn-1'
    })
    useSessionTaskStore.getState().updateTraceIndex(vaultId, 'trace-2', {
      taskId: 'task-2',
      turnId: 'turn-2'
    })

    expect(useSessionTaskStore.getState().lookupByTraceId(vaultId, 'trace-1')).toEqual({
      taskId: 'task-1',
      turnId: 'turn-1'
    })

    useSessionTaskStore.getState().clearTraceIndex(vaultId, 'task-1')
    expect(useSessionTaskStore.getState().lookupByTraceId(vaultId, 'trace-1')).toBeUndefined()
    expect(useSessionTaskStore.getState().lookupByTraceId(vaultId, 'trace-2')).toBeDefined()

    useSessionTaskStore.getState().clearTraceIndex(vaultId)
    expect(useSessionTaskStore.getState().lookupByTraceId(vaultId, 'trace-2')).toBeUndefined()
  })
})
