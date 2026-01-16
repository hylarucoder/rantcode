import { ipcRenderer } from 'electron'

export type RendererLogLevel = 'error' | 'warn' | 'info' | 'http' | 'verbose' | 'debug' | 'silly'

const ENV_MODULE_FILTER = process.env.RANTNOTE_LOG_MODULES || process.env.DEBUG || '*'
const ENV_LEVEL_THRESHOLD = (process.env.RANTNOTE_LOG_TO_MAIN_LEVEL || 'error').toLowerCase()

const levelOrder: RendererLogLevel[] = [
  'error',
  'warn',
  'info',
  'http',
  'verbose',
  'debug',
  'silly'
]

function matchGlob(pattern: string, text: string): boolean {
  if (pattern === '*') {
    return true
  }

  const parts = pattern
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)

  return parts.some((p) => {
    const escaped = p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')
    return new RegExp('^' + escaped + '$', 'i').test(text)
  })
}

function shouldSendToMain(level: RendererLogLevel): boolean {
  const thresholdIndex = levelOrder.indexOf(ENV_LEVEL_THRESHOLD as RendererLogLevel)
  const levelIndex = levelOrder.indexOf(level)

  if (thresholdIndex < 0 || levelIndex < 0) {
    return level === 'error'
  }

  return levelIndex <= thresholdIndex
}

function formatConsole(
  level: RendererLogLevel,
  mod: string,
  message: string,
  context?: unknown
): void {
  const time = new Date().toLocaleTimeString()
  const tag = `[${mod}]`
  const base = `%c${time} %c${level.toUpperCase()} %c${tag} %c${message}`

  const levelStyles: Record<string, string> = {
    error: 'color:#fff;background:#d33;padding:1px 4px;border-radius:3px',
    warn: 'color:#000;background:#f7c948;padding:1px 4px;border-radius:3px'
  }
  const defaultStyle = 'color:#fff;background:#4c78ff;padding:1px 4px;border-radius:3px'
  const styles = ['color:#999', levelStyles[level] || defaultStyle, 'color:#6a6', 'color:#222']

  const args = context ? [base, ...styles, context] : [base, ...styles]

  switch (level) {
    case 'error':
      console.error(...args)
      break
    case 'warn':
      console.warn(...args)
      break
    default:
      console.log(...args)
  }
}

function sendToMain(
  level: RendererLogLevel,
  mod: string,
  message: string,
  context?: Record<string, unknown>,
  stack?: string
): void {
  ipcRenderer.send('log:to-main', { level, module: mod, message, context, stack })
}

function makeRendererLogger(mod: string) {
  function shouldLog(moduleName: string): boolean {
    return matchGlob(ENV_MODULE_FILTER || '*', moduleName)
  }

  function logFactory(level: RendererLogLevel) {
    return function (message: string, context?: Record<string, unknown>): void {
      if (!shouldLog(mod)) {
        return
      }
      formatConsole(level, mod, message, context)
      if (shouldSendToMain(level)) {
        sendToMain(level, mod, message, context)
      }
    }
  }

  return {
    error: function (message: string, err?: unknown, context?: Record<string, unknown>): void {
      let stack: string | undefined
      let msg = message

      if (err instanceof Error) {
        stack = err.stack
        msg = `${message}: ${err.message}`
      } else if (typeof err === 'string') {
        msg = `${message}: ${err}`
      }

      if (!shouldLog(mod)) {
        return
      }

      formatConsole('error', mod, msg, context)
      if (shouldSendToMain('error')) {
        sendToMain('error', mod, msg, context, stack)
      }
    },
    warn: logFactory('warn'),
    info: logFactory('info'),
    debug: logFactory('debug')
  }
}

export type LoggerAPI = ReturnType<typeof makeRendererLogger>

export function createLoggerBridge() {
  return {
    create: function (moduleName: string): LoggerAPI {
      return makeRendererLogger(moduleName)
    },
    logToMain: function (payload: {
      level: RendererLogLevel
      module?: string
      message: string
      context?: Record<string, unknown>
    }): void {
      sendToMain(payload.level, payload.module || 'renderer', payload.message, payload.context)
    }
  }
}

export type LoggerBridge = ReturnType<typeof createLoggerBridge>
