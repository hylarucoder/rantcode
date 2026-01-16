export type RightPanelTab = 'preview' | 'trace'

/** Activity bar view type */
export type ActivityView =
  | 'dashboard'
  | 'projects'
  | 'kanban'
  | 'docs'
  | 'topic-pool'
  | 'thumbnail-pool'
  | 'youtube'
  | 'skills'
  | 'agents'
  | 'mcp'
  | 'commands'
  | 'playbooks'
  | 'git'
  | 'settings'

// ============================================================================
// Creator workflow related types
// ============================================================================

/** Topic status */
export type TopicStatus =
  | 'idea'
  | 'validated'
  | 'scheduled'
  | 'in-progress'
  | 'published'
  | 'archived'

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

// ============================================================================
// Type guards and utilities
// ============================================================================

/** All valid topic status values */
export const TOPIC_STATUSES: readonly TopicStatus[] = [
  'idea',
  'validated',
  'scheduled',
  'in-progress',
  'published',
  'archived'
] as const

/** Type guard: check if value is a valid TopicStatus */
export function isTopicStatus(v: unknown): v is TopicStatus {
  return (
    v === 'idea' ||
    v === 'validated' ||
    v === 'scheduled' ||
    v === 'in-progress' ||
    v === 'published' ||
    v === 'archived'
  )
}

/**
 * Create empty record grouped by status values
 * Generic utility for kanban-style grouping
 */
export function createEmptyByStatus<S extends string, T = unknown>(
  statuses: readonly S[]
): Record<S, T[]> {
  return Object.fromEntries(statuses.map((s) => [s, [] as T[]])) as unknown as Record<S, T[]>
}

/** Create empty topics grouped by status */
export function createEmptyTopicsByStatus(): Record<TopicStatus, Topic[]> {
  return createEmptyByStatus<TopicStatus, Topic>(TOPIC_STATUSES)
}

// Re-export SessionTask types from shared layer for convenience
export type {
  SessionTask,
  SessionRun,
  SessionTurn,
  SessionTurnInput,
  SessionTurnOutput,
  RunnerSnapshot
} from '@shared/schemas/session'
