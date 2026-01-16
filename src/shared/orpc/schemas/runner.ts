import { z } from 'zod'
import { RUNNER_VALUES } from '../../runners'

/**
 * All-in OpenCode: Runners 配置 Schema
 * 现在所有 runner 都使用 OpenCode SDK，不再需要单独的配置
 */
export const runnersCatalogSchema = z.object({})

/** Runner 执行输入 */
export const runnerRunInputSchema = z.object({
  runner: z.enum(RUNNER_VALUES).optional(),
  vaultId: z.string().optional(),
  prompt: z.string().min(1),
  extraArgs: z.array(z.string()).optional(),
  timeoutMs: z.number().int().optional(),
  /** 执行追踪标识 */
  traceId: z.string().optional(),
  /** Runner CLI 上下文标识（用于上下文续写） */
  contextId: z.string().optional(),
  /** Session binding - 当提供时，事件将携带这些 ID */
  sessionRunId: z.string().optional(),
  sessionTurnId: z.string().optional()
})

// Runner detection info (CLI path & version) - simplified for OpenCode only
export const runnerInfoSchema = z.object({
  version: z.string().optional()
})

export const runnersInfoSchema = z.object({
  opencode: runnerInfoSchema
})

// Vendor tokens (used by OpenCode SDK)
export const vendorTokensSchema = z.object({
  official: z.string().optional(),
  kimi: z.string().optional(),
  glm: z.string().optional(),
  minimax: z.string().optional()
})

// ============================================================================
// Inferred Types
// ============================================================================

/** Runners 配置目录 */
export type RunnersCatalog = z.infer<typeof runnersCatalogSchema>

/** Runner 执行输入 */
export type RunnerRunInput = z.infer<typeof runnerRunInputSchema>

/** Vendor tokens */
export type VendorTokens = z.infer<typeof vendorTokensSchema>
