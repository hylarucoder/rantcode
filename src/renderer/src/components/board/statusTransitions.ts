/**
 * Status Transitions - 状态转换工厂
 *
 * 提供通用的状态转换规则创建工具。
 */

import type { StatusTransitionConfig } from './types'

/**
 * 创建状态转换配置
 *
 * @example
 * const TASK_STATUS_CONFIG = createStatusTransitions<TaskStatus>({
 *   backlog: ['todo', 'canceled'],
 *   todo: ['doing', 'backlog', 'canceled'],
 *   // ...
 * })
 */
export function createStatusTransitions<TStatus extends string>(
  transitions: Record<TStatus, TStatus[]>
): StatusTransitionConfig<TStatus> {
  return {
    transitions,
    canTransition: (from, to) => transitions[from]?.includes(to) ?? false
  }
}
