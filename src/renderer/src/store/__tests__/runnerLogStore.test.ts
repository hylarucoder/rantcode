import { beforeEach, describe, expect, it } from 'vitest'
import { useRunnerLogStore } from '../runnerLogStore'
import type { RunnerEvent } from '@shared/types/webui'

const traceId = 'trace-1'

beforeEach(() => {
  useRunnerLogStore.setState({ entries: [] })
})

describe('useRunnerLogStore', () => {
  it('ignores non-log events', () => {
    const event: RunnerEvent = {
      type: 'start',
      traceId,
      command: ['echo', 'hi'],
      cwd: '/tmp'
    }
    useRunnerLogStore.getState().appendFromEvent(event)
    expect(useRunnerLogStore.getState().entries).toHaveLength(0)
  })

  it('appends log entries', () => {
    const event: RunnerEvent = {
      type: 'log',
      traceId,
      stream: 'stdout',
      data: 'hello'
    }
    useRunnerLogStore.getState().appendFromEvent(event)
    const entries = useRunnerLogStore.getState().entries
    expect(entries).toHaveLength(1)
    expect(entries[0]?.traceId).toBe(traceId)
    expect(entries[0]?.stream).toBe('stdout')
    expect(entries[0]?.text).toBe('hello')
    expect(entries[0]?.id.startsWith(`${traceId}-`)).toBe(true)
  })

  it('caps entries at max size', () => {
    const entries = Array.from({ length: 5000 }, (_, i) => ({
      id: `entry-${i}`,
      traceId,
      stream: 'stdout' as const,
      text: `line-${i}`,
      timestamp: i
    }))
    useRunnerLogStore.setState({ entries })

    const event: RunnerEvent = {
      type: 'log',
      traceId,
      stream: 'stderr',
      data: 'overflow'
    }
    useRunnerLogStore.getState().appendFromEvent(event)
    const next = useRunnerLogStore.getState().entries
    expect(next).toHaveLength(5000)
    expect(next[0]?.id).toBe('entry-1')
    expect(next[next.length - 1]?.text).toBe('overflow')
  })

  it('clears entries', () => {
    const event: RunnerEvent = {
      type: 'log',
      traceId,
      stream: 'stdout',
      data: 'hello'
    }
    useRunnerLogStore.getState().appendFromEvent(event)
    useRunnerLogStore.getState().clear()
    expect(useRunnerLogStore.getState().entries).toHaveLength(0)
  })
})
