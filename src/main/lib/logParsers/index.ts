/*
  Agent Trace parsers - OpenCode only
  
  现在只支持 OpenCode SDK，日志解析通过 SDK 事件流处理
*/

export * from '@shared/types/trace'

import type { TraceSession } from '@shared/types/trace'

/**
 * 解析 Agent Trace
 * OpenCode SDK 使用事件流模式，不需要传统日志解析
 * 此函数保留用于兼容性，返回空数组
 */
export function parseAgentTrace(_text: string): TraceSession[] {
  // OpenCode SDK 使用实时事件流，不需要日志解析
  return []
}
