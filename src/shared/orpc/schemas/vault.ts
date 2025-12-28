import { z } from 'zod'

export const vaultInfoSchema = z.object({
  id: z.string(),
  name: z.string(),
  repoPath: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  lastOpenedAt: z.string().optional()
})

export const createVaultInputSchema = z.object({
  repoPath: z.string(),
  name: z.string().optional()
})

export const updateVaultInputSchema = z.object({
  id: z.string(),
  name: z.string().optional(),
  repoPath: z.string().optional()
})

export const removeVaultInputSchema = z.object({
  id: z.string()
})

// ============================================================================
// Inferred Types
// ============================================================================

/** 笔记库信息 */
export type VaultInfo = z.infer<typeof vaultInfoSchema>

/** 创建笔记库输入 */
export type CreateVaultInput = z.infer<typeof createVaultInputSchema>

/** 更新笔记库输入 */
export type UpdateVaultInput = z.infer<typeof updateVaultInputSchema>
