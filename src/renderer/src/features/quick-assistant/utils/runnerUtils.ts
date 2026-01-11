/**
 * Runner 工具函数
 * 从 @shared/runners 重新导出，保持向后兼容
 */
export {
  getTokenKeyForRunner,
  getSettingsRouteForRunner
} from '@shared/runners'

/**
 * 从消息中提取时间戳
 */
export function getMessageTimestamp(msg: { id: string; createdAt?: number; startedAt?: number }): number | undefined {
  if (msg.createdAt) return msg.createdAt
  if (msg.startedAt) return msg.startedAt
  const match = msg.id.match(/-(\d{13})$/)
  if (match) return parseInt(match[1], 10)
  return undefined
}
