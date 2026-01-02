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

export {
  runnerSchema,
  runnerUIConfigSchema,
  type Runner,
  type RunnerUIConfig
}

/** UI 选择器使用的 runner 列表 */
export const RUNNER_UI_LIST: RunnerUIConfig[] = [
  { value: 'codex', label: 'codex' },
  { value: 'claude-code', label: 'claude code' },
  { value: 'claude-code-glm', label: 'claude code · glm' },
  { value: 'claude-code-kimi', label: 'claude code · kimi' },
  { value: 'claude-code-minimax', label: 'claude code · minimax' },
  { value: 'kimi-cli', label: 'kimi cli' }
]

/** 所有 runner 值的数组，用于 zod schema */
export const RUNNER_VALUES = RUNNER_UI_LIST.map((e) => e.value) as [Runner, ...Runner[]]

/** 检查 runner 是否使用 Agent SDK */
export function isAgentSDKRunner(runner: Runner): boolean {
  return runner.startsWith('claude-code')
}
