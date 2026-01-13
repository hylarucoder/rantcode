/**
 * OpenCode SDK Event Mapping (Main -> Renderer)
 *
 * 将 OpenCode SDK 事件映射为标准化的 RunnerEvent 结构，
 * 避免在渲染层解析 SDK 私有格式。
 */
import type { RunnerEvent } from '@shared/types/webui'

// OpenCode 事件类型定义（基于 SDK 事件结构）
export interface OpenCodeEvent {
  type: string
  properties?: Record<string, unknown>
  [key: string]: unknown
}

type OpenCodePart = {
  id?: string
  sessionID?: string
  messageID?: string
  type?: string
  text?: string
  callID?: string
  tool?: string
  state?: {
    status?: string
    input?: Record<string, unknown>
    output?: string
    error?: string
  }
  filename?: string
  url?: string
  source?: { text?: { value?: string } }
}

type OpenCodeMessageInfo = {
  sessionID?: string
  id?: string
  role?: string
}

type OpenCodePermission = {
  sessionID?: string
}

function formatThinking(text: string): string {
  return text
}

function resolveErrorMessage(error: unknown): string {
  if (typeof error === 'string') return error
  if (!error || typeof error !== 'object') return 'Unknown error'
  const errorRecord = error as { data?: { message?: string }; message?: string; name?: string }
  if (errorRecord.data?.message) return errorRecord.data.message
  if (errorRecord.message) return errorRecord.message
  if (errorRecord.name) return errorRecord.name
  return 'Unknown error'
}

export function getOpenCodeSessionId(event: OpenCodeEvent): string | undefined {
  const props = event.properties ?? {}

  switch (event.type) {
    case 'message.part.updated': {
      const part = (props as { part?: OpenCodePart }).part
      return part?.sessionID
    }
    case 'message.updated': {
      const info = (props as { info?: OpenCodeMessageInfo }).info
      return info?.sessionID
    }
    case 'permission.updated':
      return (props as OpenCodePermission).sessionID
    case 'permission.replied':
      return (props as { sessionID?: string }).sessionID
    case 'session.created':
    case 'session.updated':
    case 'session.deleted':
      return (props as { info?: { id?: string } }).info?.id
    case 'session.status':
    case 'session.idle':
    case 'session.compacted':
    case 'session.diff':
    case 'session.error':
      return (props as { sessionID?: string }).sessionID
    case 'todo.updated':
    case 'command.executed':
      return (props as { sessionID?: string }).sessionID
    default:
      return undefined
  }
}

function buildToolOutput(state?: OpenCodePart['state']): Record<string, unknown> | undefined {
  if (!state) return undefined

  if (state.status === 'completed') {
    return { text: state.output ?? '' }
  }
  if (state.status === 'error') {
    return { error: state.error ?? 'Unknown error' }
  }
  return undefined
}

function mapPartToRunnerEvents(traceId: string, part: OpenCodePart, delta?: string): RunnerEvent[] {
  if (!part.type) return []

  switch (part.type) {
    case 'text': {
      if (typeof delta === 'string') {
        return [{ type: 'text_delta', traceId, delta }]
      }
      if (typeof part.text === 'string') {
        return [{ type: 'text_replace', traceId, text: part.text }]
      }
      return []
    }
    case 'reasoning': {
      if (typeof delta === 'string') {
        return [{ type: 'text_delta', traceId, delta: formatThinking(delta) }]
      }
      if (typeof part.text === 'string') {
        return [{ type: 'text_replace', traceId, text: formatThinking(part.text) }]
      }
      return []
    }
    case 'tool': {
      const input = part.state?.input ?? {}
      return [
        {
          type: 'tool_call',
          traceId,
          toolName: part.tool ?? 'unknown',
          input,
          output: buildToolOutput(part.state)
        }
      ]
    }
    case 'file': {
      const path = part.filename ?? part.url ?? 'unknown'
      return [
        {
          type: 'artifact',
          traceId,
          path,
          kind: 'file',
          preview: part.source?.text?.value
        }
      ]
    }
    default:
      return []
  }
}

export function mapOpenCodeEventToRunnerEvents(
  traceId: string,
  event: OpenCodeEvent
): RunnerEvent[] {
  const props = event.properties ?? {}

  switch (event.type) {
    case 'message.part.updated': {
      const part = (props as { part?: OpenCodePart }).part
      const delta = (props as { delta?: string }).delta
      if (!part) return []
      return mapPartToRunnerEvents(traceId, part, delta)
    }
    case 'session.status': {
      const status = (props as { status?: { type?: string; message?: string } }).status
      if (status?.type === 'retry') {
        return [
          {
            type: 'log',
            traceId,
            stream: 'stderr',
            data: `Retrying: ${status.message ?? ''}\n`
          }
        ]
      }
      return []
    }
    case 'session.error': {
      const error = (props as { error?: unknown }).error
      return [
        {
          type: 'error',
          traceId,
          code: 'RUNNER_ERROR',
          message: resolveErrorMessage(error)
        }
      ]
    }
    default:
      return []
  }
}
