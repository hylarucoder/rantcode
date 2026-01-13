/**
 * Runner 配置 - 统一管理所有 runner（底层 AI 执行器）的元信息
 *
 * 使用 Zod-first 模式：Schema 定义在 @shared/schemas/runners.ts
 */

import {
  runnerSchema,
  runnerUIConfigSchema,
  type Runner,
  type RunnerUIConfig
} from './schemas/runners'

export { runnerSchema, runnerUIConfigSchema, type Runner, type RunnerUIConfig }

/** Token key 类型 */
export type TokenKey = 'official' | 'kimi' | 'glm' | 'minimax'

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
 * Runner 统一注册表 - Single Source of Truth
 * 新增 runner 只需在此处添加配置
 *
 * 迁移说明：
 * - claude-code -> opencode (使用 OpenCode SDK)
 * - claude-code-glm -> opencode-glm
 * - claude-code-kimi -> opencode-kimi
 * - claude-code-minimax -> opencode-minimax
 */
export const RUNNER_REGISTRY: Record<Runner, RunnerMeta> = {
  codex: {
    label: 'codex',
    tokenKey: null,
    settingsTab: 'codex'
  },
  opencode: {
    label: 'opencode',
    tokenKey: 'official',
    settingsTab: 'claude'
  },
  'opencode-glm': {
    label: 'opencode · glm',
    tokenKey: 'glm',
    settingsTab: 'glm'
  },
  'opencode-kimi': {
    label: 'opencode · kimi',
    tokenKey: 'kimi',
    settingsTab: 'kimi'
  },
  'opencode-minimax': {
    label: 'opencode · minimax',
    tokenKey: 'minimax',
    settingsTab: 'minimax'
  },
  'kimi-cli': {
    label: 'kimi cli',
    tokenKey: 'kimi',
    settingsTab: 'kimi'
  }
}

/** UI 选择器使用的 runner 列表（从 registry 派生） */
export const RUNNER_UI_LIST: RunnerUIConfig[] = (Object.keys(RUNNER_REGISTRY) as Runner[]).map(
  (value) => ({ value, label: RUNNER_REGISTRY[value].label })
)

/** 所有 runner 值的数组，用于 zod schema */
export const RUNNER_VALUES = Object.keys(RUNNER_REGISTRY) as [Runner, ...Runner[]]

/** 检查 runner 是否使用 OpenCode SDK */
export function isOpenCodeRunner(runner: Runner): boolean {
  return runner.startsWith('opencode')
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
