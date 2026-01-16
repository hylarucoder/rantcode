import { getLogger } from '../logging'

export interface ModuleLogger {
  error: (message: string, meta?: Record<string, unknown>) => void
  warn: (message: string, meta?: Record<string, unknown>) => void
  info: (message: string, meta?: Record<string, unknown>) => void
  debug: (message: string, meta?: Record<string, unknown>) => void
}

type LogLevel = 'error' | 'warn' | 'info' | 'debug'

function createLogMethod(
  log: ReturnType<typeof getLogger>,
  moduleName: string,
  level: LogLevel
): (message: string, meta?: Record<string, unknown>) => void {
  return function (message: string, meta?: Record<string, unknown>): void {
    log.log(level, message, { module: moduleName, ...meta })
  }
}

function createModuleLogger(moduleName: string): ModuleLogger {
  const log = getLogger()
  return {
    error: createLogMethod(log, moduleName, 'error'),
    warn: createLogMethod(log, moduleName, 'warn'),
    info: createLogMethod(log, moduleName, 'info'),
    debug: createLogMethod(log, moduleName, 'debug')
  }
}

export const loggerService = {
  child: createModuleLogger
}

