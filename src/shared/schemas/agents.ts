import { z } from 'zod'

/**
 * Agent Capability Schema
 */
export const agentCapabilitySchema = z.enum([
  'read_file',
  'write_file',
  'execute_cmd',
  'browse_web',
  'search_code'
])

export type AgentCapability = z.infer<typeof agentCapabilitySchema>

/**
 * Preset Agent ID Schema
 */
export const presetAgentIdSchema = z.enum(['analyst', 'architect', 'developer', 'tester', 'general'])

export type PresetAgentId = z.infer<typeof presetAgentIdSchema>

/**
 * Agent Config Schema
 */
export const agentConfigSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().optional(),
  systemPrompt: z.string(),
  capabilities: z.array(agentCapabilitySchema),
  defaultRunner: z
    .enum([
      'codex',
      'claude-code',
      'claude-code-glm',
      'claude-code-kimi',
      'claude-code-minimax',
      'kimi-cli'
    ])
    .optional(),
  outputSchema: z.string().optional(),
  isPreset: z.boolean().optional()
})

export type AgentConfig = z.infer<typeof agentConfigSchema>

/**
 * Agent UI Config Schema
 */
export const agentUIConfigSchema = z.object({
  value: z.string(),
  label: z.string(),
  description: z.string().optional()
})

export type AgentUIConfig = z.infer<typeof agentUIConfigSchema>
