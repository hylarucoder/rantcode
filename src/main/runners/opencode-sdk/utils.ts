/**
 * OpenCode SDK Utility Functions
 *
 * 共享工具函数，被 runner.ts, test.ts, events.ts 复用
 */

import { OPENCODE_VENDOR_CONFIGS, type VendorKey } from '@shared/config/opencodeVendors'
import type { Runner } from '@shared/runners'

import { readVendorTokens, type VendorTokens } from '../../settings/tokens'
import { RUNNER_CONFIGS } from '../detect'

import type { OpenCodeClient, ProviderConfig } from './types'

// ============================================================================
// Error Handling
// ============================================================================

/**
 * 从未知错误对象中提取错误信息
 * 支持嵌套的 data.message 结构（OpenCode SDK 错误格式）
 */
export function resolveErrorMessage(error: unknown): string {
  if (typeof error === 'string') return error
  if (!error || typeof error !== 'object') return 'Unknown error'

  const errorRecord = error as {
    data?: { message?: string }
    message?: string
    name?: string
  }

  if (errorRecord.data?.message) return errorRecord.data.message
  if (errorRecord.message) return errorRecord.message
  if (errorRecord.name) return errorRecord.name

  return 'Unknown error'
}

// ============================================================================
// Provider Configuration
// ============================================================================

const DEFAULT_MODEL = 'claude-sonnet-4-20250514'

/**
 * Vendor Key 到 Provider ID 的映射
 */
const VENDOR_TO_PROVIDER: Record<string, string> = {
  glm: 'zhipuai',
  kimi: 'moonshotai',
  minimax: 'minimax'
}

/**
 * 需要将 model ID 转为小写的 vendor
 */
const LOWERCASE_MODEL_VENDORS = new Set(['glm', 'minimax'])

/**
 * 根据 vendor key 和可选的 model override 获取 provider 配置
 */
export function getProviderConfig(vendorKey?: string, modelOverride?: string): ProviderConfig {
  const providerId = (vendorKey && VENDOR_TO_PROVIDER[vendorKey]) || 'anthropic'

  // 获取 model ID
  let modelId = modelOverride?.trim() || ''

  if (!modelId && vendorKey && vendorKey in OPENCODE_VENDOR_CONFIGS) {
    const vendorConfig = OPENCODE_VENDOR_CONFIGS[vendorKey as keyof typeof OPENCODE_VENDOR_CONFIGS]
    modelId = vendorConfig.models.primary
  }

  if (!modelId) {
    modelId = DEFAULT_MODEL
  }

  // 某些 vendor 需要小写 model ID
  if (vendorKey && LOWERCASE_MODEL_VENDORS.has(vendorKey)) {
    modelId = modelId.toLowerCase()
  }

  return { providerId, modelId }
}

/**
 * 根据 Runner 类型获取 provider 配置
 */
export function getProviderConfigForRunner(runner: Runner): ProviderConfig {
  const runnerConfig = RUNNER_CONFIGS[runner]
  const vendorKey = runnerConfig.tokenEnvKey as VendorKey | undefined

  return getProviderConfig(vendorKey)
}

// ============================================================================
// Authentication
// ============================================================================

/**
 * 使用指定的 token 配置认证
 * 用于测试场景，token 由调用方直接提供
 */
export async function configureAuthWithToken(
  client: OpenCodeClient,
  providerId: string,
  token: string
): Promise<void> {
  await client.auth.set({
    path: { id: providerId },
    body: { type: 'api', key: token }
  })
}

/**
 * 根据 Runner 类型配置认证
 * 用于运行场景，从设置中读取 token
 */
export async function configureAuthForRunner(
  client: OpenCodeClient,
  runner: Runner
): Promise<void> {
  const runnerConfig = RUNNER_CONFIGS[runner]

  if (!runnerConfig.tokenEnvKey) return

  const tokens = await readVendorTokens()
  const tokenValue = tokens[runnerConfig.tokenEnvKey as keyof VendorTokens]

  if (!tokenValue) return

  const { providerId } = getProviderConfigForRunner(runner)
  await configureAuthWithToken(client, providerId, tokenValue)
}

// ============================================================================
// Message Helpers
// ============================================================================

/**
 * 从 parts 数组中提取文本内容
 */
export function extractTextFromParts(parts?: Array<{ type?: string; text?: string }>): string {
  if (!parts?.length) return ''
  return parts
    .filter((part) => part && part.type === 'text' && typeof part.text === 'string')
    .map((part) => part.text ?? '')
    .join('')
}
