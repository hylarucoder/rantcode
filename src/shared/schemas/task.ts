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
 */
export const TaskSchema = z.object({
  id: z.string(),
  title: z.string(),
  status: TaskStatusSchema,
  priority: TaskPrioritySchema.optional(),
  owner: z.string().optional(),
  filePath: z.string(),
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
  filePath: z.string().optional(),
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
 * Runtime validators
 */
export const parseTask = (data: unknown): Task => {
  return TaskSchema.parse(data)
}

export const parsePartialTask = (data: unknown): PartialTask => {
  return PartialTaskSchema.parse(data)
}

export const parseTaskFrontmatter = (data: unknown): TaskFrontmatter => {
  return TaskFrontmatterSchema.parse(data)
}

/**
 * Safe validators (return null instead of throwing)
 */
export const safeParseTask = (data: unknown): Task | null => {
  const result = TaskSchema.safeParse(data)
  return result.success ? result.data : null
}

export const safeParsePartialTask = (data: unknown): PartialTask | null => {
  const result = PartialTaskSchema.safeParse(data)
  return result.success ? result.data : null
}

export const safeParseTaskFrontmatter = (data: unknown): TaskFrontmatter | null => {
  const result = TaskFrontmatterSchema.safeParse(data)
  return result.success ? result.data : null
}
