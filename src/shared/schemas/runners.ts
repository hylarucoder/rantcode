import { z } from 'zod'

/**
 * Runner Schema
 */
export const runnerSchema = z.enum([
  'codex',
  'claude-code',
  'claude-code-glm',
  'claude-code-kimi',
  'claude-code-minimax',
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
