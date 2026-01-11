/**
 * Electron 相关的共享类型定义
 */

import type { MessagePortMain } from 'electron'

/**
 * 扩展 MessagePortMain 类型，包含可选的 start 方法
 * 用于兼容不同版本的 Electron
 */
export type MessagePortMainWithStart = MessagePortMain & {
  start?(): void
}
