/**
 * Trace / Log Parser Test Fixtures
 * All-in OpenCode: 简化为只支持 OpenCode SDK 的 trace 格式
 */

import type { TraceSession, TraceMeta } from '../../shared/types/trace'

export function createTraceMeta(overrides: Partial<TraceMeta> = {}): TraceMeta {
  return {
    workdir: '/mock/project',
    model: 'claude-sonnet-4-20250514',
    contextId: 'ctx-12345',
    version: '1.0.0',
    ...overrides
  }
}

export function createTraceSession(overrides: Partial<TraceSession> = {}): TraceSession {
  return {
    meta: createTraceMeta(overrides.meta),
    events: overrides.events ?? []
  }
}

// OpenCode SDK event fixtures
export const opencodeSdkFixtures = {
  sessionStart: {
    type: 'session.start' as const,
    sessionId: 'session-123',
    timestamp: Date.now()
  },

  textDelta: {
    type: 'text.delta' as const,
    delta: 'Hello, I will help you with this task.',
    timestamp: Date.now()
  },

  toolCall: {
    type: 'tool.call' as const,
    toolName: 'Read',
    input: { file_path: 'src/index.ts' },
    timestamp: Date.now()
  },

  toolResult: {
    type: 'tool.result' as const,
    toolName: 'Read',
    output: { content: 'file contents here' },
    timestamp: Date.now()
  },

  sessionEnd: {
    type: 'session.end' as const,
    sessionId: 'session-123',
    success: true,
    timestamp: Date.now()
  }
}
