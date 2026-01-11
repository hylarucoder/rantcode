/**
 * 平台相关的工具函数和常量
 *
 * 用于消除代码中重复的平台判断逻辑
 */

import {
  MAIN_WINDOW_DEFAULT_WIDTH,
  MAIN_WINDOW_DEFAULT_HEIGHT,
  CHILD_WINDOW_DEFAULT_WIDTH,
  CHILD_WINDOW_DEFAULT_HEIGHT,
  TITLE_BAR_OVERLAY_HEIGHT,
  TRAFFIC_LIGHT_POSITION_X,
  TRAFFIC_LIGHT_POSITION_Y,
  ZOOM_APPLY_DEBOUNCE_MS
} from '../config/constants'

/** 平台类型 */
export type Platform = 'darwin' | 'win32' | 'linux' | 'unknown'

/** 获取当前平台 */
export function getPlatform(): Platform {
  const platform = process.platform
  if (platform === 'darwin' || platform === 'win32' || platform === 'linux') {
    return platform
  }
  return 'unknown'
}

/** 是否为 macOS */
export function isMacOS(): boolean {
  return process.platform === 'darwin'
}

/** 是否为 Windows */
export function isWindows(): boolean {
  return process.platform === 'win32'
}

/** 是否为 Linux */
export function isLinux(): boolean {
  return process.platform === 'linux'
}

/** 获取路径分隔符 */
export function getPathSeparator(): ';' | ':' {
  return process.platform === 'win32' ? ';' : ':'
}

/** 窗口配置接口 */
export interface WindowPlatformConfig {
  /** 标题栏样式 */
  titleBarStyle: 'hiddenInset' | 'hidden' | 'default'
  /** 是否显示交通灯按钮 (macOS) */
  trafficLightPosition?: { x: number; y: number }
  /** 是否需要设置窗口图标 */
  needsIcon: boolean
}

/** 获取窗口平台相关配置 */
export function getWindowConfig(hasIcon: boolean): WindowPlatformConfig {
  if (isMacOS()) {
    return {
      titleBarStyle: 'hiddenInset',
      trafficLightPosition: { x: 12, y: 10 },
      needsIcon: false
    }
  }
  return {
    titleBarStyle: 'hidden',
    needsIcon: hasIcon
  }
}

/** Vibrancy 配置接口 */
export interface VibrancyConfig {
  /** 是否支持 vibrancy */
  supported: boolean
  /** vibrancy 类型 */
  type: string
}

/** 获取 vibrancy 配置 */
export function getVibrancyConfig(
  vibrancy: boolean | string,
  defaultType?: string
): VibrancyConfig {
  if (isMacOS()) {
    return {
      supported: true,
      type: typeof vibrancy === 'string' ? vibrancy : (defaultType || 'under-window')
    }
  }
  if (isWindows()) {
    return {
      supported: true,
      type: typeof vibrancy === 'string' ? vibrancy : 'acrylic'
    }
  }
  return {
    supported: false,
    type: ''
  }
}

/** 应用 dock 图标 (macOS) */
export function applyDockIcon(
  app: Electron.App,
  icon: Electron.NativeImage
): boolean {
  if (!isMacOS()) return false
  if (!icon || icon.isEmpty()) return false

  try {
    app.dock?.setIcon(icon)
    return true
  } catch {
    return false
  }
}


/** 平台相关的默认值 (re-exported from config/constants.ts) */
export const PlatformDefaults = {
  DEFAULT_WINDOW_WIDTH: MAIN_WINDOW_DEFAULT_WIDTH,
  DEFAULT_WINDOW_HEIGHT: MAIN_WINDOW_DEFAULT_HEIGHT,
  DEFAULT_CHILD_WINDOW_WIDTH: CHILD_WINDOW_DEFAULT_WIDTH,
  DEFAULT_CHILD_WINDOW_HEIGHT: CHILD_WINDOW_DEFAULT_HEIGHT,
  TITLE_BAR_OVERLAY_HEIGHT,
  TRAFFIC_LIGHT_POSITION_X,
  TRAFFIC_LIGHT_POSITION_Y,
  ZOOM_APPLY_DEBOUNCE_MS
} as const
