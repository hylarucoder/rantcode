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
 * - projectRoot: The root of the project/workspace repository
 * - rantnote: The .rantnote directory for project-specific data (docs, tasks, etc.)
 * - empty: Alias for projectRoot (backward compatibility)
 */
export const FS_BASE_KEYS = {
  /** Project repository root directory */
  PROJECT_ROOT: 'projectRoot',
  /** Rantnote project data directory (.rantnote/) */
  RANTNOTE: '.rantnote',
  /** Empty string (alias for projectRoot) */
  EMPTY: ''
} as const

/**
 * FsBase type - union of all valid base key values
 */
export type FsBase = (typeof FS_BASE_KEYS)[keyof typeof FS_BASE_KEYS]

/**
 * Default base key when none is specified
 */
export const DEFAULT_FS_BASE = FS_BASE_KEYS.PROJECT_ROOT as const
