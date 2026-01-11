import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { useChatUIStore } from '../chatUIStore'
import { useVaultUIStore } from '../uiStore'
import { appendDeltaToMessage, applyEventToMessage } from '@/hooks/useSessionEventStream'
import type { Session, Message } from '@/features/workspace/types'
import type { RunnerEvent } from '@shared/types/webui'

const PROJECT_ID = 'project-test'

const baseMessage: Message = {
  id: 'assistant-1',
  role: 'assistant',
  content: '',
  traceId: 'job-1',
  logs: [],
  status: 'running'
}

const baseSession: Session = {
  id: 'session-1',
  title: 'Session 1',
  messages: [baseMessage]
}

beforeEach(() => {
  useChatUIStore.setState({ projects: {} })
  useVaultUIStore.setState({ projects: {} })
})

afterEach(() => {
  useChatUIStore.setState({ projects: {} })
  useVaultUIStore.setState({ projects: {} })
})

describe('useChatUIStore', () => {
  it('manages UI state for chat', () => {
    const store = useChatUIStore.getState()
    store.ensure(PROJECT_ID)
    store.setActiveSessionId(PROJECT_ID, 'session-1')
    store.setStreamingMessageId(PROJECT_ID, 'msg-1')
    store.updateTraceIndex(PROJECT_ID, 'trace-1', { sessionId: 'session-1', messageIndex: 0 })

    const project = useChatUIStore.getState().projects[PROJECT_ID]
    expect(project?.activeSessionId).toBe('session-1')
    expect(project?.streamingMessageId).toBe('msg-1')
    expect(project?.traceIndex['trace-1']).toEqual({ sessionId: 'session-1', messageIndex: 0 })
  })

  it('clears trace index correctly', () => {
    const store = useChatUIStore.getState()
    store.ensure(PROJECT_ID)
    store.updateTraceIndex(PROJECT_ID, 'trace-1', { sessionId: 'session-1', messageIndex: 0 })
    store.updateTraceIndex(PROJECT_ID, 'trace-2', { sessionId: 'session-2', messageIndex: 0 })

    // Clear by session
    store.clearTraceIndex(PROJECT_ID, 'session-1')
    const afterClear = useChatUIStore.getState().projects[PROJECT_ID]
    expect(afterClear?.traceIndex['trace-1']).toBeUndefined()
    expect(afterClear?.traceIndex['trace-2']).toBeDefined()
  })
})

describe('applyEventToMessage', () => {
  it('applies log event to message', () => {
    const logEvent: RunnerEvent = {
      type: 'log',
      traceId: 'job-1',
      stream: 'stdout',
      data: 'echo'
    }

    const result = applyEventToMessage(baseMessage, logEvent)
    expect(result.logs).toHaveLength(1)
    expect(result.logs?.[0].text).toBe('echo')
  })

  it('applies text event to message', () => {
    const textEvent: RunnerEvent = {
      type: 'text',
      traceId: 'job-1',
      text: 'Hello world',
      delta: false
    }

    const result = applyEventToMessage(baseMessage, textEvent)
    expect(result.output).toBe('Hello world')
  })

  it('applies exit event to message', () => {
    const exitEvent: RunnerEvent = {
      type: 'exit',
      traceId: 'job-1',
      code: 0,
      signal: null,
      durationMs: 5
    }

    const result = applyEventToMessage(baseMessage, exitEvent)
    expect(result.status).toBe('success')
  })

  it('applies error exit event to message', () => {
    const exitEvent: RunnerEvent = {
      type: 'exit',
      traceId: 'job-1',
      code: 1,
      signal: null,
      durationMs: 5
    }

    const result = applyEventToMessage(baseMessage, exitEvent)
    expect(result.status).toBe('error')
  })
})

describe('appendDeltaToMessage', () => {
  it('returns undefined when sessions is undefined', () => {
    const event: RunnerEvent = {
      type: 'text',
      traceId: 'job-1',
      text: 'test'
    }

    const result = appendDeltaToMessage(undefined, event)
    expect(result).toBeUndefined()
  })

  it('merges event into correct session and message', () => {
    const sessions: Session[] = [baseSession]
    const event: RunnerEvent = {
      type: 'text',
      traceId: 'job-1',
      text: 'Hello',
      delta: false
    }

    const result = appendDeltaToMessage(sessions, event)
    expect(result).toBeDefined()
    expect(result?.[0].messages[0].output).toBe('Hello')
  })

  it('returns unchanged session if traceId not found', () => {
    const sessions: Session[] = [baseSession]
    const event: RunnerEvent = {
      type: 'text',
      traceId: 'unknown-trace',
      text: 'Hello'
    }

    const result = appendDeltaToMessage(sessions, event)
    expect(result).toEqual(sessions)
  })
})

describe('useVaultUIStore', () => {
  it('updates UI preferences independently', () => {
    const uiStore = useVaultUIStore.getState()
    uiStore.ensure(PROJECT_ID)
    uiStore.setSelectedDocPath(PROJECT_ID, 'docs/readme.mdx')
    uiStore.setRightTab(PROJECT_ID, 'trace')
    uiStore.setPreviewTocOpen(PROJECT_ID, true)

    const project = useVaultUIStore.getState().projects[PROJECT_ID]
    expect(project?.selectedDocPath).toBe('docs/readme.mdx')
    expect(project?.rightTab).toBe('trace')
    expect(project?.previewTocOpen).toBe(true)
  })
})
