import { join } from 'node:path'

import { app, BrowserWindow, nativeImage, shell } from 'electron'

import { is } from '@electron-toolkit/utils'
import windowStateKeeper from 'electron-window-state'

import {
  CHILD_WINDOW_DEFAULT_HEIGHT,
  CHILD_WINDOW_DEFAULT_WIDTH,
  LOG_MODULE_WINDOW_SERVICE,
  MAIN_WINDOW_DEFAULT_HEIGHT,
  MAIN_WINDOW_DEFAULT_WIDTH,
  TITLE_BAR_OVERLAY_COLOR,
  TITLE_BAR_OVERLAY_HEIGHT,
  TITLE_BAR_OVERLAY_SYMBOL_COLOR,
  TRAFFIC_LIGHT_POSITION_X,
  TRAFFIC_LIGHT_POSITION_Y,
  ZOOM_APPLY_DEBOUNCE_MS
} from '@shared/config/constants'
import { applyDockIcon, getVibrancyConfig, getWindowConfig, isMacOS } from '@shared/utils/platform'

import { loggerService } from './loggerService'
import { getConfigRoot } from './paths'

import icon from '../../../resources/icon.png?asset'
const appIcon = nativeImage.createFromPath(icon)
const log = loggerService.child(LOG_MODULE_WINDOW_SERVICE)

// Extend BrowserWindow to support newer Electron vibrancy strings on Windows
type BrowserWindowWithExtendedVibrancy = BrowserWindow & {
  setVibrancy(type: string | null): void
}

export type ChildWindowKey = string

export class WindowService {
  private mainWindow: BrowserWindow | null = null
  private miniWindow: BrowserWindow | null = null
  private children = new Map<ChildWindowKey, BrowserWindow>()
  private zoomFactor = 1
  private appearance: {
    transparent: boolean
    vibrancy: boolean | string
  } = { transparent: false, vibrancy: false }

  configure(opts: {
    zoomFactor?: number
    appearance?: { transparent?: boolean; vibrancy?: boolean | string }
  }): void {
    if (typeof opts.zoomFactor === 'number') {
      this.zoomFactor = opts.zoomFactor
    }
    if (opts.appearance) {
      this.appearance = {
        transparent: opts.appearance.transparent ?? this.appearance.transparent,
        vibrancy: opts.appearance.vibrancy ?? this.appearance.vibrancy
      }
    }
  }

  private applyZoomPersistence(win: BrowserWindow): void {
    const self = this

    function apply(): void {
      try {
        win.webContents.setZoomFactor(self.zoomFactor)
      } catch (err) {
        log.debug('set-zoom-factor-failed', { error: err })
      }
    }

    let resizeTimer: NodeJS.Timeout | null = null

    function schedule(): void {
      if (resizeTimer) {
        clearTimeout(resizeTimer)
      }
      resizeTimer = setTimeout(apply, ZOOM_APPLY_DEBOUNCE_MS)
    }

    apply()
    win.on('ready-to-show', apply)
    win.on('show', apply)
    win.on('focus', apply)
    win.on('restore', apply)
    win.on('maximize', apply)
    win.on('unmaximize', apply)
    win.on('enter-full-screen', apply)
    win.on('leave-full-screen', apply)
    win.on('resize', schedule)
    win.webContents.on('did-finish-load', apply)
    win.webContents.on('dom-ready', apply)
  }

  private applyVibrancy(win: BrowserWindow, logLabel: string): void {
    const vib = this.appearance.vibrancy
    if (!vib) {
      return
    }

    try {
      const vibrancyConfig = getVibrancyConfig(vib)
      if (!vibrancyConfig.supported) {
        return
      }
      if (isMacOS()) {
        win.setVibrancy(vibrancyConfig.type as Parameters<BrowserWindow['setVibrancy']>[0])
      } else {
        ;(win as BrowserWindowWithExtendedVibrancy).setVibrancy(vibrancyConfig.type)
      }
    } catch (err) {
      log.warn(`${logLabel}-set-vibrancy-failed`, { error: err, vib })
    }
  }

  getMainWindow(): BrowserWindow | null {
    return this.mainWindow
  }

  showMainWindow(): void {
    const win = this.mainWindow
    if (!win) {
      return
    }
    if (win.isMinimized()) {
      win.restore()
    }
    win.show()
    win.focus()
  }

  createMainWindow(): BrowserWindow {
    // Persist and restore bounds/maximized/fullscreen state
    const state = windowStateKeeper({
      file: 'main-window.json',
      path: getConfigRoot(),
      defaultWidth: MAIN_WINDOW_DEFAULT_WIDTH,
      defaultHeight: MAIN_WINDOW_DEFAULT_HEIGHT,
      maximize: true,
      fullScreen: true
    })

    const vib = this.appearance.vibrancy
    const enableTransparent = this.appearance.transparent || !!vib

    // macOS 在开发环境下，显示 dock 图标
    if (!app.isReady()) {
      // no-op; ensure app ready elsewhere
    }
    applyDockIcon(app, appIcon)

    const windowConfig = getWindowConfig(!appIcon.isEmpty())
    const win = new BrowserWindow({
      x: state.x,
      y: state.y,
      width: state.width,
      height: state.height,
      show: false,
      autoHideMenuBar: true,
      transparent: enableTransparent,
      backgroundColor: enableTransparent ? TITLE_BAR_OVERLAY_COLOR : undefined,
      titleBarStyle: windowConfig.titleBarStyle,
      titleBarOverlay: {
        height: TITLE_BAR_OVERLAY_HEIGHT,
        color: TITLE_BAR_OVERLAY_COLOR,
        symbolColor: TITLE_BAR_OVERLAY_SYMBOL_COLOR
      },
      ...(windowConfig.trafficLightPosition
        ? {
            trafficLightPosition: {
              x: TRAFFIC_LIGHT_POSITION_X,
              y: TRAFFIC_LIGHT_POSITION_Y
            } as const
          }
        : {}),
      // Linux/Windows 设置窗口图标；macOS 通过 dock 图标控制
      ...(windowConfig.needsIcon ? { icon: appIcon } : {}),
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        nodeIntegration: false,
        webSecurity: true,
        sandbox: false
      }
    })

    this.applyVibrancy(win, 'main-window')

    state.manage(win)

    const self = this

    win.on('ready-to-show', function () {
      win.show()
    })

    win.webContents.setWindowOpenHandler(function (details) {
      void shell.openExternal(details.url)
      return { action: 'deny' }
    })

    if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
      void win.loadURL(process.env['ELECTRON_RENDERER_URL'])
    } else {
      void win.loadFile(join(__dirname, '../renderer/index.html'))
    }

    win.on('closed', function () {
      self.mainWindow = null
    })

    this.mainWindow = win
    this.applyZoomPersistence(win)
    return win
  }

  createMiniWindow(): BrowserWindow {
    if (this.miniWindow && !this.miniWindow.isDestroyed()) {
      this.miniWindow.focus()
      return this.miniWindow
    }

    const state = windowStateKeeper({
      file: 'mini-window.json',
      path: getConfigRoot(),
      defaultWidth: 360,
      defaultHeight: 120,
      maximize: false,
      fullScreen: false
    })

    const vib = this.appearance.vibrancy
    const enableTransparent = this.appearance.transparent || !!vib
    const windowConfig = getWindowConfig(!appIcon.isEmpty())
    const win = new BrowserWindow({
      x: state.x,
      y: state.y,
      width: state.width,
      height: state.height,
      useContentSize: true,
      resizable: true,
      frame: true,
      alwaysOnTop: true,
      autoHideMenuBar: true,
      transparent: enableTransparent,
      backgroundColor: enableTransparent ? TITLE_BAR_OVERLAY_COLOR : undefined,
      ...(windowConfig.needsIcon ? { icon: appIcon } : {}),
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        nodeIntegration: false,
        webSecurity: true,
        sandbox: false
      }
    })

    this.applyVibrancy(win, 'mini-window')

    state.manage(win)

    const self = this

    win.on('closed', function () {
      self.miniWindow = null
    })

    this.miniWindow = win
    this.applyZoomPersistence(win)
    return win
  }

  createChildWindow(
    key: ChildWindowKey,
    options?: {
      width?: number
      height?: number
      title?: string
      parent?: BrowserWindow | null
      modal?: boolean
      route?: string
    }
  ): BrowserWindow {
    const existing = this.children.get(key)
    if (existing && !existing.isDestroyed()) {
      existing.focus()
      return existing
    }

    const state = windowStateKeeper({
      file: `child-${key}.json`,
      path: getConfigRoot(),
      defaultWidth: options?.width ?? CHILD_WINDOW_DEFAULT_WIDTH,
      defaultHeight: options?.height ?? CHILD_WINDOW_DEFAULT_HEIGHT,
      maximize: true,
      fullScreen: false
    })

    const vib = this.appearance.vibrancy
    const enableTransparent = this.appearance.transparent || !!vib
    const windowConfig = getWindowConfig(!appIcon.isEmpty())
    const win = new BrowserWindow({
      x: state.x,
      y: state.y,
      width: state.width,
      height: state.height,
      show: true,
      autoHideMenuBar: true,
      parent: options?.parent ?? undefined,
      modal: options?.modal ?? false,
      transparent: enableTransparent,
      backgroundColor: enableTransparent ? TITLE_BAR_OVERLAY_COLOR : undefined,
      ...(windowConfig.needsIcon ? { icon: appIcon } : {}),
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        nodeIntegration: false,
        webSecurity: true,
        sandbox: false
      }
    })

    this.applyVibrancy(win, 'child-window')

    state.manage(win)

    const self = this
    const baseUrl = process.env['ELECTRON_RENDERER_URL']
    if (is.dev && baseUrl) {
      const url = options?.route ? `${baseUrl}#${options.route}` : baseUrl
      void win.loadURL(url)
    } else {
      void win.loadFile(join(__dirname, '../renderer/index.html'))
    }

    win.on('closed', function () {
      self.children.delete(key)
    })

    this.children.set(key, win)
    this.applyZoomPersistence(win)
    return win
  }
}

export const windowService = new WindowService()
