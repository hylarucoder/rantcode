/**
 * OpenCode SDK Server Lifecycle Management
 *
 * 管理 OpenCode Server 的启动和关闭
 * Server 作为单例运行，在 Electron app 启动时创建，退出时关闭
 *
 * 注意：@opencode-ai/sdk 是纯 ESM 包，需要使用动态 import() 加载
 */
import { app } from 'electron'

import { loggerService } from '../../services/loggerService'

const log = loggerService.child('opencode-server')

// Server 单例 - 使用 any 类型因为我们动态加载 SDK
let opencodeInstance: {
  client: unknown
  server: { url: string; close: () => void }
} | null = null

// Server 启动中的 Promise（防止重复启动）
let startingPromise: Promise<unknown> | null = null

const DEFAULT_PORT = 4096
const DEFAULT_HOST = '127.0.0.1'

/**
 * 动态加载 OpenCode SDK (ESM 包)
 */
async function loadOpenCodeSDK(): Promise<{
  createOpencode: (options?: { port?: number; hostname?: string }) => Promise<{
    client: unknown
    server: { url: string; close: () => void }
  }>
}> {
  // 使用动态 import 加载 ESM 包
  const sdk = await import('@opencode-ai/sdk')
  return sdk
}

/**
 * 确保 OpenCode Server 运行中，返回 Client 实例
 * 如果 Server 未启动，则启动它
 */
export async function ensureOpenCodeServer(): Promise<unknown> {
  // 已有实例，直接返回
  if (opencodeInstance) {
    return opencodeInstance.client
  }

  // 正在启动中，等待完成
  if (startingPromise) {
    return startingPromise
  }

  // 启动新实例
  startingPromise = startOpenCodeServer()

  try {
    const client = await startingPromise
    return client
  } finally {
    startingPromise = null
  }
}

/**
 * 启动 OpenCode Server
 */
async function startOpenCodeServer(): Promise<unknown> {
  log.info('Starting OpenCode Server...')

  try {
    const { createOpencode } = await loadOpenCodeSDK()

    const { client, server } = await createOpencode({
      port: DEFAULT_PORT,
      hostname: DEFAULT_HOST
    })

    opencodeInstance = { client, server }
    log.info(`OpenCode Server running at ${server.url}`)

    // 注册 app 退出时的清理逻辑 (使用 once 防止重复注册)
    app.once('before-quit', () => {
      closeOpenCodeServer()
    })

    return client
  } catch (error: unknown) {
    log.error('Failed to start OpenCode Server:', error as Record<string, unknown>)
    throw error
  }
}

/**
 * 关闭 OpenCode Server
 */
export function closeOpenCodeServer(): void {
  if (opencodeInstance) {
    log.info('Closing OpenCode Server...')
    try {
      opencodeInstance.server.close()
      opencodeInstance = null
      log.info('OpenCode Server closed')
    } catch (error: unknown) {
      log.error('Error closing OpenCode Server:', error as Record<string, unknown>)
    }
  }
}

/**
 * 获取当前 Server 状态
 */
export function getOpenCodeServerStatus(): { running: boolean; url?: string } {
  if (opencodeInstance) {
    return { running: true, url: opencodeInstance.server.url }
  }
  return { running: false }
}
