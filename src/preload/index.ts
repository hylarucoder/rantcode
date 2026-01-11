import { contextBridge, ipcRenderer } from 'electron'

import { electronAPI } from '@electron-toolkit/preload'

import { IPC_ORPC_ERROR } from '@shared/constants/ipc'
import type { IpcErrorPayload } from '@shared/ipc'

import { createDocsBridge } from './bridges/docs'
import { createLoggerBridge } from './bridges/logger'
import { createRunnersBridge } from './bridges/runners'
import { createUpdaterBridge } from './bridges/updater'
import { createVaultsBridge } from './bridges/vaults'
import { setupOrpc } from './orpc'
import { setupTelemetry } from './telemetry'

// 1) Telemetry hooks (errors/longtask/crash extra)
setupTelemetry()

// 2) oRPC + notify side channel
const { client: orpcClient, subscribeNotify } = setupOrpc()

// 3) Bootstrap theme and capture initial settings (for window.api)
type WindowWithApi = Window & {
  api?: {
    initialGeneral?: { language?: string; theme?: 'light' | 'dark' }
    [key: string]: unknown
  }
}

const initialGeneral: { language?: string; theme?: 'light' | 'dark' } = {}

void (async () => {
  try {
    const general = await orpcClient.app.getGeneral()
    const theme = general.theme
    document.documentElement.classList.toggle('dark', theme === 'dark')
    initialGeneral.language = general.language
    initialGeneral.theme = theme

    // If api already exposed, backfill
    try {
      const api = (window as WindowWithApi).api
      if (api && !('initialGeneral' in api)) {
        api.initialGeneral = { language: general.language, theme }
      }
    } catch {
      // Ignore - api may not be exposed yet
    }
  } catch {
    // Ignore - renderer fallbacks
  }
})()

// 4) Forward main-process oRPC errors to devtools
ipcRenderer.on(IPC_ORPC_ERROR, (_event, payload: IpcErrorPayload) => {
  const label = payload?.label || 'unknown'
  const msg = payload?.stack || payload?.message || ''
  console.error(`[oRPC][main->renderer] ${label}`, msg)
})

// 5) Bridges (runners + vaults + logger + updater)
const runnersBridge = createRunnersBridge(orpcClient, subscribeNotify)
const docsBridge = createDocsBridge(orpcClient, subscribeNotify)
const vaultsBridge = createVaultsBridge(orpcClient)
const loggerBridge = createLoggerBridge()
const updaterBridge = createUpdaterBridge()

// 6) Expose orpcCall function to window.api to avoid cross-context Proxy issues
function orpcCall(path: readonly string[], input: unknown): Promise<unknown> {
  try {
    let node: Record<string, unknown> = orpcClient as Record<string, unknown>
    for (const key of path) {
      node = node?.[key] as Record<string, unknown>
    }
    if (typeof node !== 'function') {
      throw new Error('Invalid oRPC path')
    }
    return (node as (input: unknown) => Promise<unknown>)(input)
  } catch (err: unknown) {
    return Promise.reject(err)
  }
}

const api = {
  electron: electronAPI,
  orpcCall,
  runners: runnersBridge,
  docs: docsBridge,
  vaults: vaultsBridge,
  logger: loggerBridge,
  updater: updaterBridge,
  initialGeneral
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('api', api)
  } catch (error: unknown) {
    console.error(error)
  }
} else {
  ;(window as WindowWithApi).api = api
}
