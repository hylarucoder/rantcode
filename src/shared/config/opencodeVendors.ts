/**
 * Unified OpenCode Vendor Configuration
 *
 * Centralized configuration for third-party API providers:
 * - Kimi (Moonshot AI)
 * - GLM (智谱 AI)
 * - Minimax
 */

export type VendorKey = 'anthropic' | 'kimi' | 'glm' | 'minimax' | 'custom'
export type VendorConfigKey = 'kimi' | 'glm' | 'minimax'

interface VendorConfig {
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

export const OPENCODE_VENDOR_CONFIGS: Record<VendorConfigKey, VendorConfig> = {
  kimi: {
    id: 'opencode-kimi',
    displayName: 'OpenCode · Kimi',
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
    id: 'opencode-glm',
    displayName: 'OpenCode · GLM',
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
    id: 'opencode-minimax',
    displayName: 'OpenCode · Minimax',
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

export type VendorConfigValue = (typeof OPENCODE_VENDOR_CONFIGS)[VendorConfigKey]
