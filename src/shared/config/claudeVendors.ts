/**
 * Unified Claude Vendor Configuration
 *
 * Centralized configuration for third-party Claude API providers:
 * - Kimi (Moonshot AI)
 * - GLM (智谱 AI)
 * - Minimax
 */

import { type VendorKey } from '@/renderer/src/features/settings/lib/vendorConfig'

export type ClaudeVendorConfigKey = 'kimi' | 'glm' | 'minimax'

interface ClaudeVendorConfig {
  /** Unique identifier for this vendor configuration */
  id: string
  /** Display name shown in UI */
  displayName: string
  /** Vendor key used internally */
  vendorKey: VendorKey
  /** Base URL for the Anthropic API proxy */
  baseUrl: string
  /** Model configuration */
  models: {
    primary: string
    fast: string
    options: readonly string[]
  }
  /** Environment variable name for API key */
  apiKeyEnv: string
  /** Token key for internal mapping */
  tokenEnvKey: 'kimi' | 'glm' | 'minimax'
  /** Vendor label shown in UI */
  vendorLabel: string
  /** CSS color classes for UI badges */
  colorClass: string
  /** Default active state */
  active: boolean
}

export const CLAUDE_VENDOR_CONFIGS: Record<ClaudeVendorConfigKey, ClaudeVendorConfig> = {
  kimi: {
    id: 'claude-kimi',
    displayName: 'Claude Code · Kimi',
    vendorKey: 'kimi',
    baseUrl: 'https://api.moonshot.cn/anthropic',
    models: {
      primary: 'kimi-k2-preview',
      fast: 'kimi-k2-turbo-preview',
      options: [
        'kimi-k2-preview',
        'kimi-k2-turbo-preview',
        'kimi-k2-thinking',
        'kimi-k2-thinking-turbo'
      ] as const
    },
    apiKeyEnv: 'KIMI_API_KEY',
    tokenEnvKey: 'kimi',
    vendorLabel: 'Moonshot AI',
    colorClass: 'text-blue-500 bg-blue-500/10',
    active: true
  },
  glm: {
    id: 'claude-glm',
    displayName: 'Claude Code · GLM',
    vendorKey: 'glm',
    baseUrl: 'https://open.bigmodel.cn/api/anthropic',
    models: {
      primary: 'GLM-4.7',
      fast: 'GLM-4.7',
      options: ['GLM-4.7', 'GLM-4.6'] as const
    },
    apiKeyEnv: 'ZHIPU_API_KEY',
    tokenEnvKey: 'glm',
    vendorLabel: '智谱 AI',
    colorClass: 'text-green-500 bg-green-500/10',
    active: false
  },
  minimax: {
    id: 'claude-minimax',
    displayName: 'Claude Code · Minimax',
    vendorKey: 'minimax',
    baseUrl: 'https://api.minimaxi.com/anthropic',
    models: {
      primary: 'MiniMax-M2',
      fast: 'MiniMax-M2',
      options: ['MiniMax-M2'] as const
    },
    apiKeyEnv: 'MINIMAX_API_KEY',
    tokenEnvKey: 'minimax',
    vendorLabel: 'Minimax AI',
    colorClass: 'text-purple-500 bg-purple-500/10',
    active: false
  }
} as const

export type ClaudeVendorConfigValue = (typeof CLAUDE_VENDOR_CONFIGS)[ClaudeVendorConfigKey]
