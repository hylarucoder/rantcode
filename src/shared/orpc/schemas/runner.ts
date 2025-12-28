import { z } from 'zod'
import { RUNNER_VALUES } from '../../runners'

// Runners: Codex CLI config
export const codexRunnerConfigSchema = z.object({
  binPath: z.string().optional(),
  args: z.array(z.string()).optional(),
  defaultModel: z.string().optional()
})

export const runnersCatalogSchema = z.object({
  codex: codexRunnerConfigSchema.optional()
})

export const codexRunnerTestResultSchema = z.object({
  ok: z.boolean(),
  error: z.string().optional(),
  output: z.string().optional()
})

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
  contextId: z.string().optional()
})

// Runner detection info (CLI path & version)
export const runnerInfoSchema = z.object({
  name: z.string().optional(),
  executablePath: z.string().optional(),
  version: z.string().optional()
})

export const runnersInfoSchema = z.object({
  codex: runnerInfoSchema,
  claudeCode: runnerInfoSchema,
  kimiCli: runnerInfoSchema.optional()
})

// Claude Code provider tokens
export const claudeTokensSchema = z.object({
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
