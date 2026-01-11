import type { Runner } from '@shared/runners'

/** Message role */
export type MessageRole = 'user' | 'assistant'

/** Execution log entry */
export interface LogEntry {
  id: string
  stream: 'stdout' | 'stderr'
  text: string
  timestamp?: number
}

/** Log metadata (for on-demand loading) */
export interface LogMeta {
  count: number
  sizeBytes: number
}

/** Message status */
export type MessageStatus = 'running' | 'success' | 'error'

/** Message in a session */
export interface Message {
  id: string
  role: MessageRole
  content: string
  /** Message creation timestamp (ms) */
  createdAt?: number
  /** Execution trace ID (for associating RunnerEvent) */
  traceId?: string
  status?: MessageStatus
  /** @deprecated Use getMessageLogs for on-demand loading */
  logs?: LogEntry[]
  /** Log metadata, associated with separate file via traceId */
  logMeta?: LogMeta
  output?: string
  errorMessage?: string
  /** Runner CLI context ID (for display) */
  contextId?: string
  /** Task execution start timestamp (ms) */
  startedAt?: number
  /** Runner that executed the task */
  runner?: string
}

/**
 * Each Runner type maps to a CLI context ID for context continuation
 * Example: { "codex": "abc123", "claude-code-glm": "xyz789" }
 */
export type RunnerContextMap = Partial<Record<Runner, string>>

/** Session */
export interface Session {
  id: string
  title: string
  messages: Message[]
  /** CLI context ID mapping for each runner, supports switching runners within same session while preserving their contexts */
  runnerContexts?: RunnerContextMap
  /** Whether archived (hidden but not deleted) */
  archived?: boolean
}

export type RightPanelTab = 'preview' | 'trace'

/** Activity bar view type */
export type ActivityView = 'dashboard' | 'projects' | 'kanban' | 'docs' | 'prompts' | 'topic-pool' | 'thumbnail-pool' | 'youtube' | 'skills' | 'agents' | 'mcp' | 'commands' | 'playbooks' | 'git' | 'settings'

// ============================================================================
// Creator workflow related types
// ============================================================================

/** Topic status */
export type TopicStatus = 'idea' | 'validated' | 'scheduled' | 'in-progress' | 'published' | 'archived'

/** Thumbnail status */
export type ThumbnailStatus = 'draft' | 'candidate' | 'selected' | 'archived'

/** Topic source type */
export type TopicSource = 'inbox' | 'transcript' | 'manual' | 'ai-suggested'

/** Topic model */
export interface Topic {
  id: string
  title: string
  status: TopicStatus
  description?: string
  sourceType?: TopicSource
  sourceRef?: string
  confidence?: number
  competitorRefs?: string[]
  vaultId?: string
  thumbnailIds?: string[]
  tags?: string[]
  createdAt: string
  updatedAt: string
}

/** Thumbnail model */
export interface Thumbnail {
  id: string
  title?: string
  status: ThumbnailStatus
  imagePath: string
  width?: number
  height?: number
  topicId: string
  createdAt: string
  updatedAt: string
}

// Re-export SessionsNamespace from shared layer for convenience
export type { SessionsNamespace } from '@shared/orpc/client-types'
