/**
 * OpenCode SDK Type Definitions
 *
 * 统一管理 OpenCode SDK 的类型定义，避免在 runner.ts 和 test.ts 中重复定义
 */

// ============================================================================
// Auth Types
// ============================================================================

export interface AuthSetOptions {
  path: { id: string }
  body: { type: string; key: string }
}

// ============================================================================
// Session Types
// ============================================================================

export interface SessionCreateOptions {
  body: { title: string }
  query?: { directory?: string }
}

export interface SessionCreateResult {
  data?: { id?: string }
  error?: unknown
}

export interface SessionPromptOptions {
  path: { id: string }
  query?: { directory?: string }
  body: {
    model: { providerID: string; modelID: string }
    parts: Array<{ type: string; text: string }>
  }
}

export interface SessionPromptResult {
  data?: {
    info?: { error?: unknown; role?: string; time?: { completed?: number } }
    parts?: Array<OpenCodePart>
  }
  error?: unknown
}

export interface SessionMessagesOptions {
  path: { id: string }
  query?: { directory?: string }
}

export interface SessionMessagesResult {
  data?: Array<SessionMessage>
  error?: unknown
}

export interface SessionDeleteOptions {
  path: { id: string }
  query?: { directory?: string }
}

// ============================================================================
// Event Types
// ============================================================================

export interface EventSubscribeOptions {
  query?: { directory?: string }
  signal?: AbortSignal
}

export interface EventSubscribeResult {
  stream: AsyncGenerator<unknown, unknown, unknown>
}

// ============================================================================
// Client Interface
// ============================================================================

/**
 * OpenCode Client 接口定义
 * 基于 @opencode-ai/sdk 动态加载，这里定义类型用于类型检查
 */
export interface OpenCodeClient {
  auth: {
    set: (options: AuthSetOptions) => Promise<unknown>
  }
  session: {
    create: (options: SessionCreateOptions) => Promise<SessionCreateResult>
    prompt: (options: SessionPromptOptions) => Promise<SessionPromptResult>
    messages: (options: SessionMessagesOptions) => Promise<SessionMessagesResult>
    delete: (options: SessionDeleteOptions) => Promise<unknown>
  }
  event: {
    subscribe: (options?: EventSubscribeOptions) => Promise<EventSubscribeResult>
  }
}

// ============================================================================
// Message & Part Types
// ============================================================================

export interface OpenCodePart {
  type?: string
  text?: string
  id?: string
  sessionID?: string
  messageID?: string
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

export interface SessionMessage {
  info?: {
    id?: string
    role?: string
    time?: { completed?: number }
    error?: unknown
  }
  parts?: Array<OpenCodePart>
}

// ============================================================================
// Provider Config
// ============================================================================

export interface ProviderConfig {
  providerId: string
  modelId: string
}
