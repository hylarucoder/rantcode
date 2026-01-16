/**
 * Unified OpenCode Vendor Configuration - Single Source of Truth
 *
 * 所有 vendor (kimi/glm/minimax) 相关配置的唯一来源
 * 其他文件应从这里导入，不要重复定义
 */

// =============================================================================
// Types
// =============================================================================

/** 所有支持的 vendor key */
export type VendorKey = 'anthropic' | 'kimi' | 'glm' | 'minimax' | 'custom'

/** 有完整配置的 vendor key (不含 anthropic/custom) */
export type VendorConfigKey = 'kimi' | 'glm' | 'minimax'

/** Token 存储使用的 key */
export type TokenKey = 'official' | 'kimi' | 'glm' | 'minimax'

/** 单个 vendor 的完整配置 */
export interface VendorConfig {
  /** Runner ID, 例如 'opencode-kimi' */
  id: string
  /** UI 显示名称 */
  displayName: string
  /** 内部标识 key */
  vendorKey: VendorKey
  /** Anthropic 兼容 API 地址 */
  baseUrl: string
  /** 模型配置 */
  models: {
    primary: string
    fast: string
    options: readonly string[]
  }
  /** API Key 环境变量名 */
  apiKeyEnv: string
  /** Token 存储 key */
  tokenEnvKey: TokenKey
  /** 厂商显示名称 */
  vendorLabel: string
  /** UI 颜色类名 */
  colorClass: string
  /** 是否默认启用 */
  active: boolean
  /** OpenCode SDK Provider ID (用于认证) */
  providerId: string
  /** 是否需要小写 model ID */
  lowercaseModel: boolean
}

// =============================================================================
// Core Configuration - Single Source of Truth
// =============================================================================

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
    active: true,
    providerId: 'moonshotai',
    lowercaseModel: false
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
    active: false,
    providerId: 'zhipuai',
    lowercaseModel: true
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
    active: false,
    providerId: 'minimax',
    lowercaseModel: true
  }
} as const

export type VendorConfigValue = (typeof OPENCODE_VENDOR_CONFIGS)[VendorConfigKey]

// =============================================================================
// Derived Constants - 从核心配置派生，避免重复定义
// =============================================================================

/** 所有 vendor config key 列表 */
export const VENDOR_CONFIG_KEYS = Object.keys(OPENCODE_VENDOR_CONFIGS) as VendorConfigKey[]

/** Vendor 颜色映射 (包含 anthropic/custom) */
export const VENDOR_COLORS: Record<VendorKey, string> = {
  kimi: OPENCODE_VENDOR_CONFIGS.kimi.colorClass,
  glm: OPENCODE_VENDOR_CONFIGS.glm.colorClass,
  minimax: OPENCODE_VENDOR_CONFIGS.minimax.colorClass,
  anthropic: 'text-orange-500 bg-orange-500/10',
  custom: 'text-gray-500 bg-gray-500/10'
}

/** Vendor 显示名称映射 */
export const VENDOR_LABELS: Record<VendorKey, string> = {
  kimi: OPENCODE_VENDOR_CONFIGS.kimi.vendorLabel,
  glm: OPENCODE_VENDOR_CONFIGS.glm.vendorLabel,
  minimax: OPENCODE_VENDOR_CONFIGS.minimax.vendorLabel,
  anthropic: 'Anthropic',
  custom: 'Custom'
}

/** Vendor 模型选项映射 */
export const VENDOR_MODEL_OPTIONS: Record<VendorKey, readonly string[]> = {
  kimi: OPENCODE_VENDOR_CONFIGS.kimi.models.options,
  glm: OPENCODE_VENDOR_CONFIGS.glm.models.options,
  minimax: OPENCODE_VENDOR_CONFIGS.minimax.models.options,
  anthropic: ['claude-sonnet-4-20250514', 'claude-3-5-sonnet-latest'] as const,
  custom: []
}

/** VendorKey 到 TokenKey 的映射 */
export const VENDOR_TOKEN_KEYS: Record<VendorKey, TokenKey> = {
  kimi: 'kimi',
  glm: 'glm',
  minimax: 'minimax',
  anthropic: 'official',
  custom: 'official'
}

/** TokenKey 到环境变量名的映射 */
export const TOKEN_ENV_NAMES: Record<TokenKey, string> = {
  kimi: OPENCODE_VENDOR_CONFIGS.kimi.apiKeyEnv,
  glm: OPENCODE_VENDOR_CONFIGS.glm.apiKeyEnv,
  minimax: OPENCODE_VENDOR_CONFIGS.minimax.apiKeyEnv,
  official: 'ANTHROPIC_API_KEY'
}

// =============================================================================
// Helper Functions
// =============================================================================

/** 通过 runner ID 获取 vendor config */
export function getVendorConfigById(runnerId: string): VendorConfig | undefined {
  return VENDOR_CONFIG_KEYS.map((k) => OPENCODE_VENDOR_CONFIGS[k]).find((v) => v.id === runnerId)
}

/** 通过 vendorKey 获取 vendor config */
export function getVendorConfig(vendorKey: VendorConfigKey): VendorConfig {
  return OPENCODE_VENDOR_CONFIGS[vendorKey]
}
