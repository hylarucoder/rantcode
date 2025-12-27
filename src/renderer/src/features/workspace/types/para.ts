/**
 * PARA (Projects, Areas, Resources, Archives) workspace structure types
 */

/** PARA directory type */
export type ParaType = 'inbox' | 'project' | 'area' | 'resource' | 'archive' | 'daily'

/** Information about a detected PARA directory */
export interface ParaDirInfo {
  path: string
  name: string
  type: ParaType
  fileCount?: number
}

/** Complete PARA structure detected in workspace */
export interface ParaStructure {
  inbox: ParaDirInfo | null
  project: ParaDirInfo | null
  area: ParaDirInfo | null
  resource: ParaDirInfo | null
  archive: ParaDirInfo | null
  daily: ParaDirInfo | null
}

/** Creator statistics for dashboard */
export interface CreatorStats {
  publishedThisWeek: number
  inProgress: number
  pendingMaterials: number
  topicPoolSize: number
  lastUpdated: string
}

/** Active project information */
export interface ActiveProject {
  id: string
  title: string
  status: 'planning' | 'in-progress' | 'review' | 'done'
  priority: 'high' | 'medium' | 'low'
  progress: number // 0-100
  filePath: string
  updatedAt?: string
}

/** Recent collection item from Resources */
export interface RecentCollection {
  path: string
  title: string
  source: 'youtube' | 'twitter' | 'rss' | 'manual' | 'other'
  capturedAt: string
  type: 'transcript' | 'article' | 'tweet' | 'note' | 'other'
}

/** Topic suggestion from AI analysis */
export interface TopicSuggestion {
  title: string
  description: string
  sourcePaths: string[]
  confidence: number // 0-1
  tags: string[]
  estimatedDifficulty?: 'low' | 'medium' | 'high'
}

/** Frontmatter for project files */
export interface ProjectFrontmatter {
  type?: 'project'
  status?: 'idea' | 'planning' | 'in-progress' | 'review' | 'done'
  priority?: 'high' | 'medium' | 'low'
  progress?: number // 0-100
  updated?: string // ISO date
  created?: string // ISO date
  tags?: string[]
  title?: string
}

/** Frontmatter for resource files */
export interface ResourceFrontmatter {
  type?: 'transcript' | 'article' | 'tweet' | 'note'
  source?: 'youtube' | 'twitter' | 'rss' | 'manual' | 'other'
  captured_at?: string // ISO date
  status?: 'raw' | 'analyzed' | 'used'
  tags?: string[]
  title?: string
}

/** Frontmatter for archive files */
export interface ArchiveFrontmatter {
  type?: 'archive' | 'project' | 'completed'
  status?: 'archived' | 'completed' | 'published'
  updated?: string // ISO date
  published_at?: string // ISO date
  title?: string
}
