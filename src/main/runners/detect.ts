/**
 * Runner Detection - OpenCode SDK Only
 *
 * All-in OpenCode: 所有 runners 都使用 OpenCode SDK Client-Server 模式
 * 配置从 OPENCODE_VENDOR_CONFIGS 派生，不再重复定义
 */

import {
  OPENCODE_VENDOR_CONFIGS,
  VENDOR_CONFIG_KEYS,
  type VendorConfigKey
} from '@shared/config/opencodeVendors'
import type { Runner } from '@shared/runners'

export type { Runner }

/** Runner 配置：显示名称、API 基础 URL、Token 环境变量 */
export interface RunnerConfig {
  displayName: string
  baseUrl?: string
  tokenEnvKey?: string
}

/**
 * 从 OPENCODE_VENDOR_CONFIGS 动态构建 RUNNER_CONFIGS
 */
function buildRunnerConfigs(): Record<Runner, RunnerConfig> {
  const configs: Record<string, RunnerConfig> = {
    // 默认 OpenCode runner
    opencode: {
      displayName: 'OpenCode',
      tokenEnvKey: 'official'
    }
  }

  // 从 vendor 配置派生
  for (const key of VENDOR_CONFIG_KEYS) {
    const vendor = OPENCODE_VENDOR_CONFIGS[key]
    configs[vendor.id] = {
      displayName: vendor.displayName,
      baseUrl: vendor.baseUrl,
      tokenEnvKey: vendor.tokenEnvKey
    }
  }

  return configs as Record<Runner, RunnerConfig>
}

export const RUNNER_CONFIGS = buildRunnerConfigs()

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

/**
 * 根据 runner ID 获取 vendor key
 */
export function getVendorKeyFromRunnerId(runnerId: string): VendorConfigKey | null {
  for (const key of VENDOR_CONFIG_KEYS) {
    if (OPENCODE_VENDOR_CONFIGS[key].id === runnerId) {
      return key
    }
  }
  return null
}
