/**
 * IPC 通道名称常量
 *
 * 统一管理所有 IPC 通道名称，避免硬编码字符串
 * 单一真实来源 (SSOT)
 */

/** oRPC 连接通道 */
export const IPC_ORPC_CONNECT = 'orpc:connect'

/** oRPC 通知连接通道 */
export const IPC_ORPC_NOTIFY_CONNECT = 'orpc:notify-connect'

/** oRPC 错误通知通道 */
export const IPC_ORPC_ERROR = 'orpc:error'

/** 日志发送到主进程通道 */
export const IPC_LOG_TO_MAIN = 'log:to-main'
