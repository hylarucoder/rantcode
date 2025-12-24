/**
 * Claude vendor configuration constants
 */

import { CLAUDE_VENDOR_CONFIGS } from '@/shared/config/claudeVendors'

export type VendorKey = 'anthropic' | 'kimi' | 'glm' | 'minimax' | 'custom'

export type ClaudeVendorConfig = {
  id: string
  displayName?: string
  vendorKey: VendorKey
  binPath: string
  args?: string[]
  promptMode?: 'stdin' | 'arg'
  promptTemplate?: string
  envVars?: Record<string, string>
  modelPrimary?: string
  modelFast?: string
  active?: boolean
  lastTestAt?: number
  lastTestOk?: boolean
}

export type VendorCatalog = Record<string, ClaudeVendorConfig>

export type TokenKey = 'official' | 'kimi' | 'glm' | 'minimax'

export const VENDOR_COLORS: Record<VendorKey, string> = {
  kimi: 'text-blue-500 bg-blue-500/10',
  glm: 'text-green-500 bg-green-500/10',
  minimax: 'text-purple-500 bg-purple-500/10',
  anthropic: 'text-orange-500 bg-orange-500/10',
  custom: 'text-gray-500 bg-gray-500/10'
}

export const VENDOR_LABELS: Record<VendorKey, string> = {
  kimi: 'Moonshot AI',
  glm: '智谱 AI',
  minimax: 'Minimax AI',
  anthropic: 'Anthropic',
  custom: 'Custom'
}

export const MODEL_OPTIONS: Record<VendorKey, readonly string[]> = {
  anthropic: ['claude-3-5-sonnet-latest', 'claude-3-haiku-latest'] as const,
  kimi: CLAUDE_VENDOR_CONFIGS.kimi.models.options,
  glm: CLAUDE_VENDOR_CONFIGS.glm.models.options,
  minimax: CLAUDE_VENDOR_CONFIGS.minimax.models.options,
  custom: []
}

export const TOKEN_KEYS: Record<VendorKey, TokenKey> = {
  kimi: 'kimi',
  glm: 'glm',
  minimax: 'minimax',
  anthropic: 'official',
  custom: 'official'
}

export const ENV_KEY_NAMES: Record<TokenKey, string> = {
  kimi: CLAUDE_VENDOR_CONFIGS.kimi.apiKeyEnv,
  glm: CLAUDE_VENDOR_CONFIGS.glm.apiKeyEnv,
  minimax: CLAUDE_VENDOR_CONFIGS.minimax.apiKeyEnv,
  official: 'ANTHROPIC_API_KEY'
}

