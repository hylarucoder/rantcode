/**
 * Task-related Zod schemas
 *
 * Provides runtime validation and type inference for Task entities.
 * This replaces the manual interface definitions to avoid circular dependencies
 * and provide better type safety.
 */

import { z } from 'zod'

/**
 * Base enums
 */
export const TaskStatusSchema = z.enum([
  'backlog',
  'todo',
  'doing',
  'in-review',
  'done',
  'canceled'
])

export const TaskPrioritySchema = z.enum(['P0', 'P1', 'P2'])

/**
 * Task schema - core entity definition
 *
 * Note: `id` is the file path (e.g., "001-Project/P101-xxx/task/my-task.mdx")
 * This is consistent with Topic where id is also the file path.
 */
export const TaskSchema = z.object({
  /** File path, used as unique identifier */
  id: z.string(),
  title: z.string(),
  status: TaskStatusSchema,
  priority: TaskPrioritySchema.optional(),
  owner: z.string().optional(),
  /** Project path this task belongs to (e.g., "001-Project/P101-xxx") */
  projectPath: z.string().optional(),
  /** Project display name (e.g., "P101-Kallaway拆解计划") */
  projectName: z.string().optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional()
})

/**
 * Partial task schema for updates
 */
export const PartialTaskSchema = TaskSchema.partial()

/**
 * Task from frontmatter (with optional fields)
 * Used when parsing from MDX frontmatter
 */
export const TaskFrontmatterSchema = z.object({
  id: z.string().optional(),
  title: z.string().optional(),
  status: TaskStatusSchema.optional(),
  priority: TaskPrioritySchema.optional(),
  owner: z.string().optional(),
  projectPath: z.string().optional(),
  projectName: z.string().optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional()
})

/**
 * Type inference
 */
export type TaskStatus = z.infer<typeof TaskStatusSchema>
export type TaskPriority = z.infer<typeof TaskPrioritySchema>
export type Task = z.infer<typeof TaskSchema>
export type PartialTask = z.infer<typeof PartialTaskSchema>
export type TaskFrontmatter = z.infer<typeof TaskFrontmatterSchema>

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
export const { parse: parseTask, safeParse: safeParseTask } = createParsers(TaskSchema)
export const { parse: parsePartialTask, safeParse: safeParsePartialTask } =
  createParsers(PartialTaskSchema)
export const { parse: parseTaskFrontmatter, safeParse: safeParseTaskFrontmatter } =
  createParsers(TaskFrontmatterSchema)
