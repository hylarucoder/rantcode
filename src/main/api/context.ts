import { BrowserWindow } from 'electron'
import type { WebContents } from 'electron'

import { IPC_ORPC_ERROR } from '@shared/constants/ipc'

import { loggerService } from '../services/loggerService'
import { vaultContextManager } from '../services/vaultContext'

export const orpcLog = loggerService.child('orpc')

/**
 * Extract context keys from input for logging
 */
export function extractInputContext(input: unknown): Record<string, unknown> | undefined {
  if (!input || typeof input !== 'object') {
    return undefined
  }

  const inputRecord = input as Record<string, unknown>
  const keys = ['vaultId', 'sessionId', 'messageId', 'traceId'] as const
  const ctx: Record<string, unknown> = {}

  for (const key of keys) {
    const value = inputRecord[key]
    if (typeof value === 'string') {
      ctx[key] = value
    }
  }

  return Object.keys(ctx).length > 0 ? ctx : undefined
}

/** Broadcast error to all windows and log it */
export function broadcastError(label: string, error: unknown, input?: unknown): void {
  const errorWithStack = error as { stack?: string; message?: string }
  const msg = errorWithStack?.message || String(error)
  const inputCtx = extractInputContext(input)

  orpcLog.error(`call failed: ${label}`, {
    label,
    message: msg,
    stack: errorWithStack?.stack,
    ...inputCtx
  })

  try {
    const windows = BrowserWindow.getAllWindows()
    for (const win of windows) {
      win.webContents.send(IPC_ORPC_ERROR, {
        label,
        stack: errorWithStack?.stack,
        message: errorWithStack?.message
      })
    }
  } catch {
    // Ignored - notification is best-effort
  }
}

/** Wrap handler with unified error handling */
export function withErrorHandler<T>(label: string, fn: () => Promise<T>): () => Promise<T> {
  return async function (): Promise<T> {
    try {
      return await fn()
    } catch (err: unknown) {
      broadcastError(label, err)
      throw err
    }
  }
}

/** Wrap handler with input and unified error handling */
export function withInputErrorHandler<I, T>(
  label: string,
  fn: (input: I) => Promise<T>
): (ctx: { input: I }) => Promise<T> {
  return async function ({ input }): Promise<T> {
    try {
      return await fn(input)
    } catch (err: unknown) {
      broadcastError(label, err, input)
      throw err
    }
  }
}

/** Wrap vault-aware handler with automatic active vaultId injection */
export function withVaultContext<I extends { vaultId?: string }, T>(
  label: string,
  fn: (input: I & { vaultId: string }) => Promise<T>
): (ctx: { input: I }) => Promise<T> {
  return async function ({ input }): Promise<T> {
    // If vaultId not provided, get from active vault context
    let vaultId = input.vaultId
    if (!vaultId) {
      vaultId = vaultContextManager.getActiveVaultOrThrow()
    }
    const enrichedInput = { ...input, vaultId } as I & { vaultId: string }

    try {
      return await fn(enrichedInput)
    } catch (err: unknown) {
      broadcastError(label, err, enrichedInput)
      throw err
    }
  }
}

/**
 * Get the WebContents for the current oRPC call.
 *
 * - Prefers the currently focused window
 * - Falls back to the first available window if no focused window
 * - Returns null if no windows are available
 */
export function getActiveWebContents(): WebContents | null {
  const focused = BrowserWindow.getFocusedWindow()
  if (focused && !focused.isDestroyed()) {
    return focused.webContents
  }

  const candidates = BrowserWindow.getAllWindows().filter((w) => !w.isDestroyed())
  if (candidates.length > 0) {
    return candidates[0].webContents
  }

  return null
}
