/**
 * OpenCode vendor configuration - re-export from shared config
 *
 * 从 @shared/config/opencodeVendors.ts 重导出，保持向后兼容
 */

// Re-export core types and constants from the single source of truth
export {
  type VendorKey,
  type VendorConfigKey,
  type TokenKey,
  OPENCODE_VENDOR_CONFIGS,
  VENDOR_COLORS,
  VENDOR_LABELS,
  VENDOR_MODEL_OPTIONS as MODEL_OPTIONS,
  VENDOR_TOKEN_KEYS as TOKEN_KEYS,
  TOKEN_ENV_NAMES as ENV_KEY_NAMES
} from '@shared/config/opencodeVendors'

// Rename the static config type to avoid confusion
export type { VendorConfig as StaticVendorConfig } from '@shared/config/opencodeVendors'

/**
 * User-saved vendor configuration (stored in vendors.json)
 *
 * 这是用户可编辑的配置，与静态 VendorConfig 不同
 */
export interface SavedVendorConfig {
  /** 唯一标识符 */
  id: string
  /** UI 显示名称 */
  displayName?: string
  /** 内部标识 key */
  vendorKey: import('@shared/config/opencodeVendors').VendorKey
  /** 可执行文件路径 (legacy, 现在使用 SDK 模式不需要) */
  binPath: string
  /** 命令行参数 */
  args?: string[]
  /** Prompt 传递模式 */
  promptMode?: 'stdin' | 'arg'
  /** Prompt 模板 */
  promptTemplate?: string
  /** 自定义环境变量 */
  envVars?: Record<string, string>
  /** 主模型 */
  modelPrimary?: string
  /** 快速模型 */
  modelFast?: string
  /** 是否启用 */
  active?: boolean
  /** 上次测试时间 */
  lastTestAt?: number
  /** 上次测试是否成功 */
  lastTestOk?: boolean
}

/** Backward compatibility alias */
export type VendorConfig = SavedVendorConfig

/** 用户保存的 vendor 配置集合 */
export type VendorCatalog = Record<string, SavedVendorConfig>
