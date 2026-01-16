import { z } from 'zod'

/**
 * Runner Schema
 *
 * All-in OpenCode: 只支持 OpenCode SDK 相关的 runners
 * - opencode: 默认 Anthropic Claude
 * - opencode-glm: 智谱 GLM
 * - opencode-kimi: Moonshot Kimi
 * - opencode-minimax: MiniMax
 */
export const runnerSchema = z.enum([
  'opencode',
  'opencode-glm',
  'opencode-kimi',
  'opencode-minimax'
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
