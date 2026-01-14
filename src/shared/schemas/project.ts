/**
 * Project-related Zod schemas
 *
 * Defines the structure for project.md frontmatter metadata.
 * Each project directory can contain a project.md file with project info.
 */

import { z } from 'zod'

/**
 * Project status enum
 */
export const ProjectStatusSchema = z.enum(['active', 'paused', 'completed', 'archived'])

/**
 * Project priority (reuse task priority levels)
 */
export const ProjectPrioritySchema = z.enum(['P0', 'P1', 'P2'])

/**
 * Project frontmatter schema - parsed from project.md
 */
export const ProjectFrontmatterSchema = z.object({
  /** Display name (overrides directory name) */
  name: z.string().optional(),
  /** Project status */
  status: ProjectStatusSchema.optional(),
  /** Priority level */
  priority: ProjectPrioritySchema.optional(),
  /** Project owner/responsible person */
  owner: z.string().optional(),
  /** Start date (ISO string or YYYY-MM-DD) */
  startDate: z.string().optional(),
  /** Due date (ISO string or YYYY-MM-DD) */
  dueDate: z.string().optional(),
  /** Tags for categorization */
  tags: z.array(z.string()).optional()
})

/**
 * Full project schema - includes computed fields
 */
export const ProjectSchema = z.object({
  /** Unique ID - the project directory path relative to vault (e.g., "001-Project/P101-xxx") */
  id: z.string(),
  /** Directory name (e.g., "P101-Kallaway拆解计划") */
  dirName: z.string(),
  /** Display name - from frontmatter or derived from dirName */
  name: z.string(),
  /** Full path to project.md file */
  filePath: z.string(),
  /** Project status */
  status: ProjectStatusSchema.optional(),
  /** Priority level */
  priority: ProjectPrioritySchema.optional(),
  /** Project owner */
  owner: z.string().optional(),
  /** Start date */
  startDate: z.string().optional(),
  /** Due date */
  dueDate: z.string().optional(),
  /** Tags */
  tags: z.array(z.string()).optional()
})

/**
 * Type inference
 */
export type ProjectStatus = z.infer<typeof ProjectStatusSchema>
export type ProjectPriority = z.infer<typeof ProjectPrioritySchema>
export type ProjectFrontmatter = z.infer<typeof ProjectFrontmatterSchema>
export type Project = z.infer<typeof ProjectSchema>

/**
 * Project metadata file name
 */
export const PROJECT_META_FILE = 'project.md'

/**
 * Helper to create parse and safeParse functions for a schema
 */
function createParsers<T>(schema: z.ZodSchema<T>) {
  return {
    parse: (data: unknown): T => schema.parse(data),
    safeParse: (data: unknown): T | null => {
      const result = schema.safeParse(data)
      return result.success ? result.data : null
    }
  }
}

/**
 * Runtime validators
 */
export const { parse: parseProject, safeParse: safeParseProject } = createParsers(ProjectSchema)
export const { parse: parseProjectFrontmatter, safeParse: safeParseProjectFrontmatter } =
  createParsers(ProjectFrontmatterSchema)
