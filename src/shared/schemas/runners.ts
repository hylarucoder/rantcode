import { z } from 'zod'

/**
 * Runner Schema
 *
 * 迁移后的 runner 类型：
 * - opencode: 默认 Anthropic Claude
 * - opencode-glm: 智谱 GLM
 * - opencode-kimi: Moonshot Kimi
 * - opencode-minimax: MiniMax
 * - codex: OpenAI Codex CLI
 * - kimi-cli: Moonshot Kimi CLI
 */
export const runnerSchema = z.enum([
  'codex',
  'opencode',
  'opencode-glm',
  'opencode-kimi',
  'opencode-minimax',
  'kimi-cli'
])

export type Runner = z.infer<typeof runnerSchema>

/**
 * Runner UI Config Schema
 */
export const runnerUIConfigSchema = z.object({
  value: runnerSchema,
  label: z.string()
})

export type RunnerUIConfig = z.infer<typeof runnerUIConfigSchema>
