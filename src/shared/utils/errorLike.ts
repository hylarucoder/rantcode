/**
 * Type guard for objects with a message property
 */
export function isErrorLike(value: unknown): value is { message: string } {
  if (typeof value !== 'object' || value === null) return false
  const v = value as { message?: unknown }
  return typeof v.message === 'string'
}

/**
 * Type guard for errors with a code property (e.g., NodeJS.ErrnoException)
 */
export function isErrorWithCode(err: unknown): err is { code: string } {
  return typeof err === 'object' && err !== null && 'code' in err && typeof err.code === 'string'
}

/**
 * Extract error message from unknown error value
 */
export function getErrorMessage(err: unknown): string {
  if (isErrorLike(err)) return err.message
  if (err instanceof Error) return err.message
  if (typeof err === 'string') return err
  if (typeof err === 'number' || typeof err === 'boolean' || typeof err === 'bigint') {
    return String(err)
  }
  return 'unknown error'
}

/**
 * Type guard for NodeJS.ErrnoException
 */
export function isErrnoException(err: unknown): err is NodeJS.ErrnoException {
  return isErrorWithCode(err) && ('errno' in err || 'path' in err || 'syscall' in err)
}
