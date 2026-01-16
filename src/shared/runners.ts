/**
 * Runner 配置 - 统一管理所有 runner（底层 AI 执行器）的元信息
 *
 * 使用 Zod-first 模式：Schema 定义在 @shared/schemas/runners.ts
 *
 * All-in OpenCode: 只支持 OpenCode SDK 相关的 runners
 */

import {
  runnerSchema,
  runnerUIConfigSchema,
  type Runner,
  type RunnerUIConfig
} from './schemas/runners'
import {
  OPENCODE_VENDOR_CONFIGS,
  VENDOR_CONFIG_KEYS,
  type TokenKey,
  type VendorConfigKey
} from './config/opencodeVendors'

export { runnerSchema, runnerUIConfigSchema, type Runner, type RunnerUIConfig }
export type { TokenKey }

/** Runner 完整配置 */
export interface RunnerMeta {
  /** UI 显示名称 */
  label: string
  /** 对应的 token key，null 表示不需要 token */
  tokenKey: TokenKey | null
  /** 设置页面的 tab 参数 */
  settingsTab: string
}

/**
 * 从 OPENCODE_VENDOR_CONFIGS 派生 vendor runners 配置
 */
function buildVendorRunnerRegistry(): Record<string, RunnerMeta> {
  const registry: Record<string, RunnerMeta> = {}
  for (const key of VENDOR_CONFIG_KEYS) {
    const config = OPENCODE_VENDOR_CONFIGS[key]
    registry[config.id] = {
      label: `opencode · ${key}`,
      tokenKey: config.tokenEnvKey,
      settingsTab: key
    }
  }
  return registry
}

/**
 * Runner 统一注册表 - 从 OPENCODE_VENDOR_CONFIGS 派生
 */
export const RUNNER_REGISTRY: Record<Runner, RunnerMeta> = {
  // 默认的 OpenCode runner (Anthropic)
  opencode: {
    label: 'opencode',
    tokenKey: 'official',
    settingsTab: 'claude'
  },
  // 从 vendor 配置派生的 runners
  ...buildVendorRunnerRegistry()
} as Record<Runner, RunnerMeta>

/** UI 选择器使用的 runner 列表（从 registry 派生） */
export const RUNNER_UI_LIST: RunnerUIConfig[] = (Object.keys(RUNNER_REGISTRY) as Runner[]).map(
  (value) => ({ value, label: RUNNER_REGISTRY[value].label })
)

/** 所有 runner 值的数组，用于 zod schema */
export const RUNNER_VALUES = Object.keys(RUNNER_REGISTRY) as [Runner, ...Runner[]]

/** 检查 runner 是否使用 OpenCode SDK (现在全部都是) */
export function isOpenCodeRunner(_runner: Runner): boolean {
  return true
}

/** 获取 runner 对应的 token key */
export function getTokenKeyForRunner(runner: Runner): TokenKey | null {
  return RUNNER_REGISTRY[runner]?.tokenKey ?? null
}

/** 获取 runner 对应的设置页面路由 */
export function getSettingsRouteForRunner(runner: Runner): string {
  const tab = RUNNER_REGISTRY[runner]?.settingsTab
  return tab ? `/settings?agents=${tab}` : '/settings'
}

/** 从 runner ID 获取 vendor key (如果是 vendor runner) */
export function getVendorKeyFromRunner(runner: Runner): VendorConfigKey | null {
  for (const key of VENDOR_CONFIG_KEYS) {
    if (OPENCODE_VENDOR_CONFIGS[key].id === runner) {
      return key
    }
  }
  return null
}
