import { z } from 'zod'

import { createJsonStore } from './jsonStore'

export const claudeTokensSchema = z.object({
  official: z.string().optional(),
  kimi: z.string().optional(),
  glm: z.string().optional(),
  minimax: z.string().optional()
})

export type ClaudeTokens = z.infer<typeof claudeTokensSchema>

const tokensStore = createJsonStore<ClaudeTokens>('claude.tokens.json', {
  defaultValue: {},
  schema: claudeTokensSchema
})

export function readClaudeTokens(): Promise<ClaudeTokens> {
  return tokensStore.read()
}

export function writeClaudeTokens(data: ClaudeTokens): Promise<void> {
  return tokensStore.write(data)
}
