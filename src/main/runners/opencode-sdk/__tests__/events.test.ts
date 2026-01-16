import { describe, expect, it } from 'vitest'
import { getOpenCodeSessionId, mapOpenCodeEventToRunnerEvents } from '../events'

describe('opencode event mapping', () => {
  describe('getOpenCodeSessionId', () => {
    it('reads session id from message.part.updated', () => {
      const id = getOpenCodeSessionId({
        type: 'message.part.updated',
        properties: { part: { sessionID: 's1' } }
      })
      expect(id).toBe('s1')
    })

    it('reads session id from message.updated', () => {
      const id = getOpenCodeSessionId({
        type: 'message.updated',
        properties: { info: { sessionID: 's2' } }
      })
      expect(id).toBe('s2')
    })

    it('reads session id from session.created', () => {
      const id = getOpenCodeSessionId({
        type: 'session.created',
        properties: { info: { id: 's3' } }
      })
      expect(id).toBe('s3')
    })

    it('reads session id from session.status', () => {
      const id = getOpenCodeSessionId({
        type: 'session.status',
        properties: { sessionID: 's4' }
      })
      expect(id).toBe('s4')
    })

    it('reads session id from todo.updated', () => {
      const id = getOpenCodeSessionId({
        type: 'todo.updated',
        properties: { sessionID: 's5' }
      })
      expect(id).toBe('s5')
    })

    it('returns undefined for unknown types', () => {
      const id = getOpenCodeSessionId({ type: 'unknown' })
      expect(id).toBeUndefined()
    })
  })

  describe('mapOpenCodeEventToRunnerEvents', () => {
    it('maps text delta parts', () => {
      const events = mapOpenCodeEventToRunnerEvents('t1', {
        type: 'message.part.updated',
        properties: {
          part: { type: 'text', text: 'hello' },
          delta: 'hi'
        }
      })
      expect(events).toEqual([{ type: 'text_delta', traceId: 't1', delta: 'hi' }])
    })

    it('maps text replace parts', () => {
      const events = mapOpenCodeEventToRunnerEvents('t1', {
        type: 'message.part.updated',
        properties: {
          part: { type: 'text', text: 'hello' }
        }
      })
      expect(events).toEqual([{ type: 'text_replace', traceId: 't1', text: 'hello' }])
    })

    it('maps reasoning parts as thinking', () => {
      const events = mapOpenCodeEventToRunnerEvents('t1', {
        type: 'message.part.updated',
        properties: {
          part: { type: 'reasoning', text: 'think' }
        }
      })
      expect(events).toEqual([{ type: 'thinking_replace', traceId: 't1', text: 'think' }])
    })

    it('maps tool parts with completed output', () => {
      const events = mapOpenCodeEventToRunnerEvents('t1', {
        type: 'message.part.updated',
        properties: {
          part: {
            type: 'tool',
            tool: 'search',
            state: { status: 'completed', input: { q: 'x' }, output: 'done' }
          }
        }
      })
      expect(events).toEqual([
        {
          type: 'tool_call',
          traceId: 't1',
          toolName: 'search',
          input: { q: 'x' },
          output: { text: 'done' }
        }
      ])
    })

    it('maps tool parts with error output', () => {
      const events = mapOpenCodeEventToRunnerEvents('t1', {
        type: 'message.part.updated',
        properties: {
          part: {
            type: 'tool',
            tool: 'search',
            state: { status: 'error', input: { q: 'x' }, error: 'bad' }
          }
        }
      })
      expect(events).toEqual([
        {
          type: 'tool_call',
          traceId: 't1',
          toolName: 'search',
          input: { q: 'x' },
          output: { error: 'bad' }
        }
      ])
    })

    it('maps file parts to artifacts', () => {
      const events = mapOpenCodeEventToRunnerEvents('t1', {
        type: 'message.part.updated',
        properties: {
          part: {
            type: 'file',
            filename: 'a.txt',
            source: { text: { value: 'preview' } }
          }
        }
      })
      expect(events).toEqual([
        {
          type: 'artifact',
          traceId: 't1',
          path: 'a.txt',
          kind: 'file',
          preview: 'preview'
        }
      ])
    })

    it('maps session retry status to log event', () => {
      const events = mapOpenCodeEventToRunnerEvents('t1', {
        type: 'session.status',
        properties: { status: { type: 'retry', message: 'oops' } }
      })
      expect(events).toEqual([
        {
          type: 'log',
          traceId: 't1',
          stream: 'stderr',
          data: 'Retrying: oops\n'
        }
      ])
    })

    it('ignores session status without retry', () => {
      const events = mapOpenCodeEventToRunnerEvents('t1', {
        type: 'session.status',
        properties: { status: { type: 'ok', message: 'done' } }
      })
      expect(events).toEqual([])
    })

    it('maps session error to error event', () => {
      const events = mapOpenCodeEventToRunnerEvents('t1', {
        type: 'session.error',
        properties: { error: { data: { message: 'bad' } } }
      })
      expect(events).toEqual([
        {
          type: 'error',
          traceId: 't1',
          code: 'RUNNER_ERROR',
          message: 'bad'
        }
      ])
    })
  })
})
