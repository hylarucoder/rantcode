import { z } from 'zod'
import { baseKeySchema } from './common'
import type { FsBase } from '../../constants'

/** 文件系统节点（递归类型） - 使用接口定义以避免循环推断问题 */
export interface FsTreeNode {
  path: string
  name: string
  dir: boolean
  children?: FsTreeNode[]
}

export const fsTreeNodeSchema: z.ZodType<FsTreeNode> = z.lazy(() =>
  z.object({
    path: z.string(),
    name: z.string(),
    dir: z.boolean(),
    children: z.array(fsTreeNodeSchema).optional()
  })
)

export const fsFileSchema = z.object({
  path: z.string(),
  content: z.string()
})

export const fsTreeInputSchema = z.object({
  base: baseKeySchema.optional(),
  depth: z.number().int().optional(),
  projectId: z.string().optional()
})

export const fsReadInputSchema = z.object({
  base: baseKeySchema.optional(),
  path: z.string().min(1),
  projectId: z.string().optional()
})

export const fsWriteInputSchema = z.object({
  base: baseKeySchema.optional(),
  path: z.string().min(1),
  content: z.string(),
  projectId: z.string().optional()
})

export const fsRemoveInputSchema = z.object({
  base: baseKeySchema.optional(),
  path: z.string().min(1),
  projectId: z.string().optional()
})

/** 文件系统文件 */
export type FsFile = z.infer<typeof fsFileSchema>

/** 重新导出 FsBase 类型 */
export type { FsBase }

// ============================================================================
// Validators
// ============================================================================

/**
 * Safely parse unknown data as FsTreeNode
 */
export function safeParseFsTreeNode(data: unknown): FsTreeNode | null {
  const result = fsTreeNodeSchema.safeParse(data)
  return result.success ? result.data : null
}

/**
 * Safely parse unknown data as FsTreeNode[]
 */
export function safeParseFsTreeNodeArray(data: unknown): FsTreeNode[] | null {
  const schema = z.array(fsTreeNodeSchema)
  const result = schema.safeParse(data)
  return result.success ? result.data : null
}
