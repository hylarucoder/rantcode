import { app, crashReporter, ipcMain } from 'electron'
import { promises as fs } from 'fs'
import { join } from 'path'

import winston from 'winston'
import DailyRotateFile from 'winston-daily-rotate-file'
import { z } from 'zod'

import { IPC_LOG_TO_MAIN } from '@shared/constants/ipc'
import { getErrorMessage } from '@shared/utils/errorLike'

import { getLogsPath } from './services/paths'

const LOG_LEVELS = ['error', 'warn', 'info', 'http', 'verbose', 'debug', 'silly'] as const
type LogLevel = (typeof LOG_LEVELS)[number]

export type LogPayload = {
  level: LogLevel
  module?: string
  message: string
  context?: Record<string, unknown>
  stack?: string
}

const logPayloadSchema = z.object({
  level: z.enum(LOG_LEVELS),
  module: z.string().optional(),
  message: z.string(),
  context: z.record(z.string(), z.unknown()).optional(),
  stack: z.string().optional()
})

let logger: winston.Logger | null = null

/** Extend CrashReporter type to include undocumented getParameters method */
interface CrashReporterExtended {
  getParameters?: () => Record<string, string>
}

function getCrashExtra(): Record<string, string> | undefined {
  try {
    const extended = crashReporter as unknown as CrashReporterExtended
    const params = extended?.getParameters?.()
    if (params && typeof params === 'object') {
      return params as Record<string, string>
    }
  } catch {
    // Ignore - crash reporter may not support getParameters
  }
  return undefined
}

function buildLogger(): winston.Logger {
  const userLogs = getLogsPath()
  fs.mkdir(userLogs, { recursive: true }).catch((err: unknown) => {
    console.error('Failed to create logs directory:', getErrorMessage(err))
  })

  const { combine, timestamp, printf, colorize, splat, errors, json, metadata } = winston.format

  const toLogString = (value: unknown): string => {
    if (typeof value === 'string') return value
    if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
      return String(value)
    }
    return ''
  }

  const consoleFormat = combine(
    colorize({ all: true }),
    timestamp({ format: 'HH:mm:ss.SSS' }),
    errors({ stack: true }),
    splat(),
    metadata({ fillExcept: ['message', 'level', 'timestamp', 'module'] }),
    printf(({ level, message, timestamp, module, stack, metadata }) => {
      const moduleLabel = toLogString(module)
      const mod = moduleLabel ? `[${moduleLabel}]` : ''
      const ctx = metadata && Object.keys(metadata).length ? ` ${JSON.stringify(metadata)}` : ''
      const messageText = toLogString(message)
      const stackText = toLogString(stack)
      const line = stackText ? `${messageText}\n${stackText}` : messageText
      const ts = toLogString(timestamp)
      const lvl = toLogString(level)
      return `${ts} ${lvl} ${mod} ${line}${ctx}`
    })
  )

  const fileFormat = combine(timestamp(), errors({ stack: true }), splat(), json())

  const transports: winston.transport[] = [
    new DailyRotateFile({
      filename: join(userLogs, 'app-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxFiles: '14d',
      maxSize: '10m',
      zippedArchive: true,
      level: process.env.RANTNOTE_FILE_LOG_LEVEL || 'info',
      format: fileFormat
    })
  ]

  if (process.env.NODE_ENV !== 'production' || process.env.RANTNOTE_CONSOLE_LOG === '1') {
    transports.push(
      new winston.transports.Console({
        level: process.env.RANTNOTE_CONSOLE_LOG_LEVEL || 'debug',
        format: consoleFormat
      })
    )
  }

  return winston.createLogger({
    level: (process.env.RANTNOTE_LOG_LEVEL as LogLevel) || 'info',
    defaultMeta: {
      pid: process.pid,
      process: 'main',
      version: app.getVersion(),
      platform: process.platform,
      arch: process.arch
    },
    transports
  })
}

export function getLogger(): winston.Logger {
  if (!logger) logger = buildLogger()
  return logger
}

export function setupLoggingIPC(): void {
  const log = getLogger()
  ipcMain.on(IPC_LOG_TO_MAIN, (_evt, payload: unknown) => {
    const result = logPayloadSchema.safeParse(payload)
    if (!result.success) return
    const { level, module, message, context, stack } = result.data
    log.log(level || 'info', message, {
      module,
      context,
      stack,
      crashExtra: getCrashExtra()
    })
  })
}

export function setupProductionExceptionHandlers(): void {
  if (process.env.NODE_ENV !== 'production') return
  const log = getLogger()
  process.on('uncaughtException', (err: unknown) => {
    const message = getErrorMessage(err)
    const stack = err instanceof Error ? err.stack : undefined
    log.error('uncaughtException', { stack, message, module: 'process' })
  })
  process.on('unhandledRejection', (reason: unknown) => {
    const msg =
      typeof reason === 'string'
        ? reason
        : (reason as { message?: string })?.message || 'unhandledRejection'
    const stack = (reason as { stack?: string })?.stack
    log.error('unhandledRejection', { message: msg, stack, module: 'process' })
  })
}

export function logRendererTelemetry(payload: {
  type?: string
  message?: string
  stack?: string
  info?: unknown
}): void {
  const kind = payload?.type || 'renderer-telemetry'
  const level: LogLevel = kind === 'longtask' ? 'warn' : 'error'

  let msg = payload?.message
  if (!msg && payload?.info) {
    msg = JSON.stringify(payload.info)
  }

  const log = getLogger()
  log.log(level, msg || kind, {
    module: 'renderer',
    context: payload?.info,
    stack: payload?.stack,
    crashExtra: getCrashExtra()
  })
}
