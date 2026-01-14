import { execSync } from 'node:child_process'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'

import { app, BrowserWindow, crashReporter, ipcMain, net, protocol } from 'electron'
import type { RenderProcessGoneDetails } from 'electron'
import { electronApp } from '@electron-toolkit/utils'

import { SHELL_COMMAND_TIMEOUT_MS } from '@shared/config/constants'
import type { FsBase } from '@shared/constants'
import { generalSettingsSchema } from '@shared/orpc/schemas'
import { humanizeDuration } from '@shared/utils/humanize'

import { closeDatabase, initDatabase } from './db/client'
import { logRendererTelemetry, setupLoggingIPC, setupProductionExceptionHandlers } from './logging'
import { setupOrpcBridge } from './bridges/orpc'
import { loggerService } from './services/logger'
import { resolveBaseDir } from './services/vaults'
import { windowService } from './services/window'
import { applyAutoLaunch } from './settings/autoLaunch'
import type { GeneralSettings } from './settings/general'
import { readGeneralSettings } from './settings/general'
import { onGeneralChange, initSettings } from './settings/store'
import { updateService } from './updater'

/**
 * Fix PATH environment variable for macOS/Linux packaged apps.
 * GUI apps don't inherit the shell's PATH, which prevents finding node/codex/claude-code commands.
 */
function fixPath(): void {
  const t0 = Date.now()
  if (process.platform === 'win32') {
    console.log(`[perf] fixPath skipped (win32)`)
    return
  }

  try {
    // Get user's default shell
    const shell = process.env.SHELL || '/bin/zsh'
    // Run shell and get PATH environment variable
    const t1 = Date.now()
    // Use -lc (login, non-interactive) instead of -ilc to skip loading interactive shell plugins
    // This significantly speeds up startup by avoiding oh-my-zsh, nvm hooks, etc.
    const pathOutput = execSync(`${shell} -lc 'echo $PATH'`, {
      encoding: 'utf8',
      timeout: SHELL_COMMAND_TIMEOUT_MS,
      env: { ...process.env, DISABLE_AUTO_UPDATE: 'true' }
    }).trim()
    console.log(`[perf] fixPath shell exec: ${Date.now() - t1}ms`)

    if (pathOutput) {
      // Remove potential ANSI escape sequences
      // eslint-disable-next-line no-control-regex
      const cleanPath = pathOutput.replace(/\x1B\[[0-9;]*[a-zA-Z]/g, '')
      process.env.PATH = cleanPath
    }
  } catch {
    // If getting PATH fails, add common paths as fallback
    const fallbackPaths = [
      '/usr/local/bin',
      '/opt/homebrew/bin',
      '/opt/homebrew/sbin',
      `${process.env.HOME}/.nvm/versions/node/*/bin`,
      `${process.env.HOME}/.local/bin`,
      `${process.env.HOME}/bin`,
      process.env.PATH
    ].filter(Boolean)
    process.env.PATH = fallbackPaths.join(':')
    console.log(`[perf] fixPath fallback used`)
  }
  console.log(`[perf] fixPath total: ${Date.now() - t0}ms`)
}

fixPath()

// Dev/prod user data isolation: modify userData path in dev to avoid polluting production data
try {
  if (!app.isPackaged || process.env.NODE_ENV !== 'production') {
    const devUserData = path.join(app.getPath('appData'), `${app.getName()} (Dev)`)
    app.setPath('userData', devUserData)
  }
} catch {
  // Ignore - userData path setting may fail
}

/**
 * Get the config root path for early settings (before app.ready).
 */
function getEarlyConfigRoot(): string {
  const home = os.homedir()
  const isDev = !app.isPackaged || process.env.NODE_ENV !== 'production'
  return path.join(home, isDev ? '.rantnote-dev' : '.rantnote')
}

/**
 * Read settings early (before app.ready) to configure platform-level behavior.
 */
function readEarlySettings(): GeneralSettings {
  const t0 = Date.now()
  try {
    const configRoot = getEarlyConfigRoot()

    // Read settings.json
    const storeFile = path.join(configRoot, 'settings.json')
    try {
      const raw = fs.readFileSync(storeFile, 'utf8')
      const parsed = JSON.parse(raw) as unknown
      const general =
        typeof parsed === 'object' && parsed !== null
          ? (parsed as { general?: unknown }).general
          : undefined
      const result = generalSettingsSchema.safeParse(general)
      if (result.success) {
        console.log(`[perf] readEarlySettings (settings.json): ${Date.now() - t0}ms`)
        return result.data
      }
    } catch {
      // Fall through to legacy file
    }

    // Fallback legacy file
    const legacy = path.join(configRoot, 'general.settings.json')
    const raw = fs.readFileSync(legacy, 'utf8')
    const legacyParsed = JSON.parse(raw) as unknown
    const result = generalSettingsSchema.safeParse(legacyParsed)
    if (result.success) {
      console.log(`[perf] readEarlySettings (legacy): ${Date.now() - t0}ms`)
      return result.data
    }
  } catch {
    // Ignore and use defaults
  }

  // Defaults from schema
  console.log(`[perf] readEarlySettings (defaults): ${Date.now() - t0}ms`)
  return generalSettingsSchema.parse({})
}

const early = readEarlySettings()

// Wayland Shortcuts portal (global shortcuts on Wayland)
try {
  const enablePortal = early.appearance.waylandShortcutsPortal !== false
  if (process.platform === 'linux' && enablePortal) {
    app.commandLine.appendSwitch('enable-features', 'GlobalShortcutsPortal')
  }
} catch {
  // Ignore - commandLine switch may fail
}

// Hardware acceleration toggle
try {
  if (early.appearance.hardwareAcceleration === false) {
    app.disableHardwareAcceleration()
  }
} catch {
  // Ignore - hardware acceleration toggle may fail
}

// Enforce single-instance: keep one running app and focus existing window
const gotTheLock = app.requestSingleInstanceLock()

if (!gotTheLock) {
  app.quit()
} else {
  // Production global exception handlers (uncaught/unhandled)
  setupProductionExceptionHandlers()
  const lifeLog = loggerService.child('app.lifecycle')
  // Start crash reporter as early as possible to capture native crashes
  try {
    crashReporter.start({
      uploadToServer: false,
      compress: true,
      ignoreSystemCrashHandler: false,
      extra: {
        app_version: app.getVersion(),
        process: 'main',
        platform: process.platform,
        arch: process.arch
      }
    })
  } catch {
    // ignore crash reporter start errors
  }

  // Register custom protocol for local file access (must be before app.ready)
  protocol.registerSchemesAsPrivileged([
    {
      scheme: 'local-file',
      privileges: {
        secure: true,
        supportFetchAPI: true,
        bypassCSP: true,
        stream: true
      }
    }
  ])

  // Re-focus existing window when a second instance is launched
  app.on('second-instance', function () {
    lifeLog.info('second-instance')
    const [win] = BrowserWindow.getAllWindows()
    if (win) {
      if (win.isMinimized()) {
        win.restore()
      }
      win.show()
      win.focus()
    }
  })

  void app.whenReady().then(async function () {
    const t0 = Date.now()
    console.log(`[perf] app.whenReady() callback start`)
    lifeLog.info('app-ready')
    // Set app user model id for Windows to match electron-builder appId
    electronApp.setAppUserModelId('com.electron.app')

    // Initialize SQLite database (critical - app cannot function without it)
    const tDb = Date.now()
    await initDatabase()
    console.log(`[perf] initDatabase: ${Date.now() - tDb}ms`)
    lifeLog.info('database-initialized')

    // Initialize settings (critical - app needs settings to function)
    const tSettings = Date.now()
    await initSettings()
    console.log(`[perf] initSettings: ${Date.now() - tSettings}ms`)
    lifeLog.info('settings-initialized')

    // Setup RPC bridge between renderer and main process (synchronous, must be first)
    const tIpc = Date.now()
    setupLoggingIPC()
    setupOrpcBridge()
    console.log(`[perf] IPC setup: ${Date.now() - tIpc}ms`)

    // Register local-file protocol handler
    // URL format: local-file://{vaultId}/{base}/{relativePath}
    protocol.handle('local-file', async function (request): Promise<Response> {
      try {
        const url = new URL(request.url)
        const hostnameVaultId = url.hostname

        // pathname: /{base}/{path...}
        const parts = url.pathname
          .slice(1)
          .split('/')
          .filter((part) => part.length > 0)

        let vaultId = hostnameVaultId
        let base: string | undefined
        let rest: string[] = []

        if (vaultId) {
          if (parts.length < 2) {
            lifeLog.warn('local-file: invalid path', { url: request.url })
            return new Response('Invalid path', { status: 400 })
          }
          ;[base, ...rest] = parts
        } else {
          // Legacy format: local-file:///{vaultId}/{base}/{relativePath}
          if (parts.length < 3) {
            lifeLog.warn('local-file: invalid path', { url: request.url })
            return new Response('Invalid path', { status: 400 })
          }
          ;[vaultId, base, ...rest] = parts
        }

        if (!vaultId || !base) {
          lifeLog.warn('local-file: invalid path', { url: request.url })
          return new Response('Invalid path', { status: 400 })
        }

        // Decode each segment separately
        const relativePath = rest.map(decodeURIComponent).join('/')
        const baseDir = await resolveBaseDir(base as FsBase, vaultId)
        const absPath = path.resolve(baseDir, relativePath)

        lifeLog.debug('local-file request', { vaultId, base, relativePath, absPath })

        // Security: ensure path is within baseDir
        if (!absPath.startsWith(path.resolve(baseDir))) {
          lifeLog.warn('local-file: access denied', { absPath, baseDir })
          return new Response('Access denied', { status: 403 })
        }

        return net.fetch(`file://${absPath}`)
      } catch (err) {
        lifeLog.error('local-file protocol error', {
          error: (err as Error).message,
          url: request.url
        })
        return new Response('Not found', { status: 404 })
      }
    })

    // Create window immediately (synchronous critical path)
    const tWin = Date.now()
    windowService.createMainWindow()
    console.log(`[perf] createMainWindow: ${Date.now() - tWin}ms`)
    lifeLog.info('main-window-created')

    const dt = Date.now() - t0
    console.log(`[perf] total app.whenReady to window: ${dt}ms`)
    lifeLog.info(`initial window ready in ${humanizeDuration(dt)}`)

    // Background initialization (after window is visible)
    void (async function () {
      const t1 = Date.now()
      try {
        // Warm up GPU process (background)
        try {
          void app.getGPUInfo('basic')
        } catch {
          // Ignore GPU info errors
        }
        const dt1 = Date.now() - t1
        lifeLog.debug(`GPU warmup in ${humanizeDuration(dt1)}`)

        // Load settings (background)
        const t2 = Date.now()
        const settings = readGeneralSettings()
        windowService.configure({
          zoomFactor: settings.zoomFactor,
          appearance: {
            transparent: settings.appearance.transparent,
            vibrancy: settings.appearance.vibrancy
          }
        })
        void applyAutoLaunch(settings.autoLaunch)

        onGeneralChange(function (next, prev) {
          windowService.configure({
            zoomFactor: next.zoomFactor,
            appearance: {
              transparent: next.appearance.transparent,
              vibrancy: next.appearance.vibrancy
            }
          })
          if (prev?.autoLaunch !== next.autoLaunch) {
            void applyAutoLaunch(next.autoLaunch)
          }
        })

        const dt2 = Date.now() - t2
        lifeLog.debug(`settings loaded in ${humanizeDuration(dt2)}`)

        // Initialize auto-updater (background, after settings loaded)
        try {
          updateService.init()
          // Check for updates after a short delay to not block startup
          setTimeout(function () {
            lifeLog.info('checking for updates...')
            void updateService.checkForUpdates().then(function (state) {
              if (state.status === 'available') {
                lifeLog.info('update available', { version: state.info?.version })
              } else if (state.status === 'error') {
                lifeLog.warn('update check failed', { error: state.error })
              } else {
                lifeLog.debug('no update available')
              }
            })
          }, 5000) // 5 seconds after startup
        } catch {
          // Ignore updater init errors
        }
      } catch {
        // Ignore background initialization errors
      }
    })()

    // Default open or close DevTools by F12 in development
    // and ignore CommandOrControl + R in production.
    app.on('browser-window-created', function (_, window) {
      lifeLog.debug('browser-window-created', { id: window.id })

      // Track renderer responsiveness and exits for diagnostics
      window.on('unresponsive', function () {
        try {
          crashReporter.addExtraParameter('renderer_unresponsive_at', new Date().toISOString())
        } catch {
          // Ignore crash reporter errors
        }
        lifeLog.warn('renderer-unresponsive', { id: window.id })
      })

      window.webContents.on(
        'render-process-gone',
        function (_event, details: RenderProcessGoneDetails) {
          try {
            crashReporter.addExtraParameter('renderer_gone_reason', `${details.reason}`)
            if (details.exitCode !== undefined) {
              crashReporter.addExtraParameter('renderer_exit_code', String(details.exitCode))
            }
          } catch {
            // Ignore crash reporter errors
          }
          lifeLog.warn('render-process-gone', { reason: details.reason, code: details.exitCode })
        }
      )

      window.webContents.on('before-input-event', function (event, input) {
        const isF12 = input.code === 'F12'
        const isToggleDevtools =
          (input.control || input.meta) && input.shift && input.key.toLowerCase() === 'i'

        if (isF12 || isToggleDevtools) {
          event.preventDefault()
          if (window.webContents.isDevToolsOpened()) {
            window.webContents.closeDevTools()
          } else {
            window.webContents.openDevTools({ mode: 'detach' })
          }
          return
        }

        // Optional: Cmd/Ctrl+Alt+J opens window (UI) devtools
        const isWindowDevtools =
          (input.control || input.meta) && input.alt && input.key.toLowerCase() === 'j'

        if (isWindowDevtools) {
          event.preventDefault()
          if (window.webContents.isDevToolsOpened()) {
            window.webContents.closeDevTools()
          } else {
            window.webContents.openDevTools({ mode: 'detach' })
          }
        }
      })
    })

    // IPC helpers
    ipcMain.on('ping', function () {
      lifeLog.debug('pong')
    })

    // Telemetry from renderer for diagnostics
    ipcMain.on('telemetry:renderer-error', function (_evt, payload: unknown) {
      const telemetry =
        typeof payload === 'object' && payload !== null
          ? (payload as { type?: string; message?: string; info?: unknown; stack?: string })
          : {}
      logRendererTelemetry(telemetry)
      const kind = telemetry.type || 'unknown'
      const msg = telemetry.message || (telemetry.info ? JSON.stringify(telemetry.info) : '')
      lifeLog.warn('telemetry', { kind, msg })
    })

    app.on('activate', function () {
      // On macOS it's common to re-create a window in the app when the
      // dock icon is clicked and there are no other windows open.
      if (BrowserWindow.getAllWindows().length === 0) {
        lifeLog.info('activate-no-window')
        windowService.createMainWindow()
      } else {
        lifeLog.debug('activate')
      }
    })
  })
}

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', function () {
  loggerService.child('app.lifecycle').info('window-all-closed')
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// App quit handler
app.on('before-quit', function () {
  loggerService.child('app.lifecycle').info('app-quitting')
  // Close database connection
  try {
    closeDatabase()
  } catch {
    // Ignore close errors
  }
})

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.
