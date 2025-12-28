import * as fs from 'node:fs/promises'
import { getSettingsPath, getConfigRoot } from '../paths'
import { z } from 'zod'

export const claudeTokensSchema = z.object({
  official: z.string().optional(),
  kimi: z.string().optional(),
  glm: z.string().optional(),
  minimax: z.string().optional()
})

export type ClaudeTokens = z.infer<typeof claudeTokensSchema>

function getClaudeTokensPath(): string {
  return getSettingsPath('claude.tokens.json')
}

export async function readClaudeTokens(): Promise<ClaudeTokens> {
  const file = getClaudeTokensPath()
  try {
    const raw = await fs.readFile(file, 'utf8')
    const parsed = JSON.parse(raw) as unknown
    const result = claudeTokensSchema.safeParse(parsed)
    return result.success ? result.data : {}
  } catch {
    return {}
  }
}

export async function writeClaudeTokens(tokens: ClaudeTokens): Promise<void> {
  const file = getClaudeTokensPath()
  await fs.mkdir(getConfigRoot(), { recursive: true })
  await fs.writeFile(file, JSON.stringify(tokens, null, 2), 'utf8')
}
