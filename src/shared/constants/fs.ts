/**
 * File System Base Constants
 *
 * Centralized constants for file system base directories.
 * Used across main process, renderer, and shared schemas.
 */

// ============================================================================
// Base Directory Keys
// ============================================================================

/**
 * File system base directory keys
 *
 * - vaultRoot: The root of the vault/repository
 * - rantnote: The .rantnote directory for vault-specific data (docs, tasks, etc.)
 * - empty: Alias for vaultRoot (backward compatibility)
 */
export const FS_BASE_KEYS = {
  /** Vault repository root directory */
  VAULT_ROOT: 'vaultRoot',
  /** Rantnote vault data directory (.rantnote/) */
  RANTNOTE: '.rantnote',
  /** Empty string (alias for vaultRoot) */
  EMPTY: ''
} as const

/**
 * FsBase type - union of all valid base key values
 */
export type FsBase = (typeof FS_BASE_KEYS)[keyof typeof FS_BASE_KEYS]

/**
 * Default base key when none is specified
 */
export const DEFAULT_FS_BASE = FS_BASE_KEYS.VAULT_ROOT as const
