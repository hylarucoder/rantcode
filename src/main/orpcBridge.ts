import { ipcMain } from 'electron'
import type { Context } from '@orpc/server'
import { setHiddenRouterContract } from '@orpc/server'
import { StandardRPCHandler } from '@orpc/server/standard'
import { createServerPeerHandleRequestFn } from '@orpc/server/standard-peer'
import { ServerPeer } from '@orpc/standard-server-peer'
import type { EncodedMessage } from '@orpc/standard-server-peer'

import { SLOW_ORPC_THRESHOLD_MS } from '@shared/config/constants'
import { IPC_ORPC_CONNECT, IPC_ORPC_NOTIFY_CONNECT } from '@shared/constants/ipc'
import { contract as rantnoteContract } from '@shared/orpc/contract'
import type { MessagePortMainWithStart } from '@shared/types/electron'

import { orpcLog } from './api/context'
import { router } from './api/router'
import { registerNotifyPort, unregisterNotifyPort } from './notifyBridge'

/**
 * Tracks which contentsId has already registered a destroyed cleanup listener,
 * to avoid triggering `once('destroyed', ...)` multiple times for the same WebContents.
 */
const notifyDestroyTracked = new Set<number>()

/**
 * Set up oRPC server over Electron MessagePort (renderer <-> main).
 *
 * Renderer should call: ipcRenderer.postMessage('orpc:connect', null, [port])
 * and use @orpc/client RPCLink with that MessagePort.
 */
export function setupOrpcBridge(): void {
  // Attach shared contract to the router for introspection/tools
  try {
    setHiddenRouterContract(router, rantnoteContract)
  } catch {
    // ignored - tooling contract linking may be unavailable in prod
  }

  const handler = new StandardRPCHandler<Context>(router, {
    // Prefix is optional; keep default so procedures map to /system/health etc internally.
  })

  ipcMain.on(IPC_ORPC_CONNECT, (event) => {
    const [port] = event.ports
    if (!port) return
    orpcLog.info('renderer connected')

    // Wire ServerPeer to the MessagePort
    const peer = new ServerPeer(async (encoded) => {
      // Forward encoded messages back to renderer
      port.postMessage(encoded)
    })

    const handleRequest = createServerPeerHandleRequestFn(handler, {
      context: {} as Context
    })

    // Handle incoming messages
    port.on('message', (event) => {
      const t0 = Date.now()
      // Let ServerPeer decode and route
      const data = (event as unknown as { data: EncodedMessage }).data
      void peer
        .message(data, handleRequest)
        .then(() => {
          const dt = Date.now() - t0
          // 只在请求耗时超过阈值时打印警告，正常情况不打印日志
          if (dt > SLOW_ORPC_THRESHOLD_MS) {
            orpcLog.warn('orpc-message-slow', { durationMs: dt })
          }
        })
        .catch((err) => {
          const asErr = err as { stack?: string; message?: string }
          orpcLog.error('failed to handle message', {
            message: asErr?.message,
            stack: asErr?.stack
          })
        })
    })

    // Start the port; renderer owns the other end
    ;(port as MessagePortMainWithStart).start?.()
  })

  // Secondary notify channel (server -> renderer) for out-of-band events
  ipcMain.on(IPC_ORPC_NOTIFY_CONNECT, (event) => {
    const [port] = event.ports
    if (!port) return
    const wc = event.sender
    registerNotifyPort(wc.id, port)
    if (!notifyDestroyTracked.has(wc.id)) {
      notifyDestroyTracked.add(wc.id)
      wc.once('destroyed', () => {
        unregisterNotifyPort(wc.id)
        notifyDestroyTracked.delete(wc.id)
      })
    }
  })
}
