/**
 * Notify 通道类型定义
 *
 * 使用 Zod-first 模式：Schema 定义在 @shared/schemas/webui.ts
 */

import {
  docsWatcherEventSchema,
  runnerEventSchema,
  type DocsWatcherEvent,
  type RunnerEvent
} from './schemas/webui'

export {
  docsWatcherEventSchema,
  runnerEventSchema,
  type DocsWatcherEvent,
  type RunnerEvent
}

/**
 * 所有支持的 Notify topic
 */
export type NotifyTopic = 'docs' | 'runner' | 'runner.event'

/**
 * Topic -> Payload 类型映射
 */
export interface NotifyPayloadMap {
  docs: DocsWatcherEvent
  runner: RunnerEvent
  'runner.event': RunnerEvent
}

/**
 * 类型安全的 subscribeNotify 签名
 */
export type SubscribeNotifyFn = <T extends NotifyTopic>(
  topic: T,
  handler: (payload: NotifyPayloadMap[T]) => void
) => () => void

/**
 * Notify 消息结构（通过 MessagePort 传输）
 */
export interface NotifyMessage<T extends NotifyTopic = NotifyTopic> {
  topic: T
  payload: NotifyPayloadMap[T]
}
