export type RightPanelTab = 'preview' | 'trace'

/** Activity bar view type */
export type ActivityView =
  | 'dashboard'
  | 'projects'
  | 'kanban'
  | 'docs'
  | 'prompts'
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

// Re-export SessionTask types from shared layer for convenience
export type {
  SessionTask,
  SessionRun,
  SessionTurn,
  SessionTurnInput,
  SessionTurnOutput,
  RunnerSnapshot
} from '@shared/schemas/session'
