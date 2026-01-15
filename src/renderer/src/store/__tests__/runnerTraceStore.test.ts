import { beforeEach, describe, expect, it } from 'vitest'
import { useRunnerTraceStore } from '../runnerTraceStore'
import type { RunnerEvent } from '@shared/types/webui'
import type { TraceSession } from '@shared/types/trace'

const traceId = 'trace-1'

beforeEach(() => {
  useRunnerTraceStore.setState({ sessions: [], traceId: null })
})

describe('useRunnerTraceStore', () => {
  it('sets trace id and resets sessions on start', () => {
    useRunnerTraceStore.setState({ sessions: [{ meta: {}, events: [] }], traceId: 'old' })
    const event: RunnerEvent = {
      type: 'start',
      traceId,
      command: ['echo', 'hi'],
      cwd: '/tmp'
    }
    useRunnerTraceStore.getState().updateFromEvent(event)
    const state = useRunnerTraceStore.getState()
    expect(state.traceId).toBe(traceId)
    expect(state.sessions).toEqual([])
  })

  it('updates sessions on trace event', () => {
    const sessions: TraceSession[] = [{ meta: { model: 'test' }, events: [] }]
    const event: RunnerEvent = {
      type: 'trace',
      traceId,
      sessions
    }
    useRunnerTraceStore.getState().updateFromEvent(event)
    expect(useRunnerTraceStore.getState().sessions).toEqual(sessions)
  })

  it('ignores unrelated events', () => {
    useRunnerTraceStore.setState({ sessions: [{ meta: {}, events: [] }], traceId })
    const event: RunnerEvent = {
      type: 'log',
      traceId,
      stream: 'stdout',
      data: 'hello'
    }
    useRunnerTraceStore.getState().updateFromEvent(event)
    const state = useRunnerTraceStore.getState()
    expect(state.traceId).toBe(traceId)
    expect(state.sessions).toHaveLength(1)
  })

  it('clears trace data', () => {
    useRunnerTraceStore.setState({ sessions: [{ meta: {}, events: [] }], traceId })
    useRunnerTraceStore.getState().clear()
    const state = useRunnerTraceStore.getState()
    expect(state.traceId).toBeNull()
    expect(state.sessions).toEqual([])
  })
})
