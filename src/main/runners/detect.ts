/**
 * Runner Detection - OpenCode SDK Only
 *
 * All-in OpenCode: 所有 runners 都使用 OpenCode SDK Client-Server 模式
 */

import { OPENCODE_VENDOR_CONFIGS } from '@shared/config/opencodeVendors'
import type { Runner } from '@shared/runners'

export type { Runner }

/** Runner 配置：显示名称、API 基础 URL、Token 环境变量 */
interface RunnerConfig {
  displayName: string
  baseUrl?: string
  tokenEnvKey?: string
}

/**
 * OpenCode SDK Runner 配置
 * 所有 runners 都使用 SDK 的 Client-Server 模式，不需要本地二进制
 */
const RUNNER_CONFIGS: Record<Runner, RunnerConfig> = {
  opencode: {
    displayName: 'OpenCode',
    tokenEnvKey: 'official'
  },
  'opencode-glm': {
    displayName: 'OpenCode (GLM)',
    baseUrl: OPENCODE_VENDOR_CONFIGS.glm.baseUrl,
    tokenEnvKey: OPENCODE_VENDOR_CONFIGS.glm.tokenEnvKey
  },
  'opencode-kimi': {
    displayName: 'OpenCode (Kimi)',
    baseUrl: OPENCODE_VENDOR_CONFIGS.kimi.baseUrl,
    tokenEnvKey: OPENCODE_VENDOR_CONFIGS.kimi.tokenEnvKey
  },
  'opencode-minimax': {
    displayName: 'OpenCode (Minimax)',
    baseUrl: OPENCODE_VENDOR_CONFIGS.minimax.baseUrl,
    tokenEnvKey: OPENCODE_VENDOR_CONFIGS.minimax.tokenEnvKey
  }
}

export { RUNNER_CONFIGS }

export interface DetectResult {
  name: Runner
  version?: string
}

/**
 * 检测 runner 可用性
 * OpenCode SDK runners 总是可用（使用 SDK 模式）
 */
export async function detect(runner: Runner): Promise<DetectResult> {
  return { name: runner, version: 'sdk' }
}

/**
 * 检测所有 runners
 * All-in OpenCode: 只返回 opencode runner 状态
 */
export async function detectAll(): Promise<{
  opencode: DetectResult
}> {
  const opencode = await detect('opencode')
  return { opencode }
}
