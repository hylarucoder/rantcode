/**
 * oRPC 客户端类型定义
 *
 * 这些类型用于 renderer 层调用 oRPC API 时的类型断言。
 */

import type { Runner } from '../runners'

/**
 * 各 runner 的 CLI 上下文标识映射
 * 键是可选的，与 renderer 层的 RunnerContextMap 兼容
 */
export type RunnerContextMap = Partial<Record<Runner, string>>
