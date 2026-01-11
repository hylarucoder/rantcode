/**
 * 环境变量配置
 * 统一管理所有环境变量的读取和默认值
 */

/** 日志相关环境变量 */
export const LOG_CONFIG = {
  /** 日志级别 */
  level: process.env.RANTNOTE_LOG_LEVEL || 'info',

  /** 日志模块过滤 */
  modules: process.env.RANTNOTE_LOG_MODULES || process.env.DEBUG || '*',

  /** 控制台日志开关 */
  consoleEnabled: process.env.RANTNOTE_CONSOLE_LOG === '1',

  /** 文件日志级别 */
  fileLevel: process.env.RANTNOTE_FILE_LOG_LEVEL || 'info'
} as const

/** 更新相关环境变量 */
export const UPDATE_CONFIG = {
  /** 是否启用自动更新 */
  enabled: process.env.RANTNOTE_AUTO_UPDATE !== 'false'
} as const

/** 开发模式环境变量 */
export const DEV_CONFIG = {
  /** 是否为开发环境 */
  isDev: process.env.NODE_ENV !== 'production',

  /** 是否启用调试模式 */
  isDebug: process.env.DEBUG !== undefined
} as const
