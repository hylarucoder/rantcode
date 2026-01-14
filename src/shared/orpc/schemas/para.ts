/**
 * PARA Configuration Schemas
 *
 * Defines the schema for PARA directory configuration.
 * Stored in {vaultRoot}/.rantnote/para.json
 */

import { z } from 'zod'

// ============================================================================
// PARA Directory Configuration
// ============================================================================

/**
 * PARA type enum - the six directory types
 */
export const paraTypeSchema = z.enum(['inbox', 'project', 'area', 'resource', 'archive', 'daily'])

export type ParaType = z.infer<typeof paraTypeSchema>

/**
 * Default directory names for each PARA type
 */
export const DEFAULT_PARA_DIRS: Record<ParaType, string> = {
  inbox: '000-Inbox',
  project: '001-Project',
  area: '002-Area',
  resource: '003-Resource',
  archive: '004-Archive',
  daily: '009-Daily'
}

/**
 * PARA configuration schema
 * Maps each PARA type to its actual directory path
 */
export const paraConfigSchema = z.object({
  /** Inbox directory path (e.g., "000-Inbox") */
  inbox: z.string().default(DEFAULT_PARA_DIRS.inbox),
  /** Project directory path (e.g., "001-Project") */
  project: z.string().default(DEFAULT_PARA_DIRS.project),
  /** Area directory path (e.g., "002-Area") */
  area: z.string().default(DEFAULT_PARA_DIRS.area),
  /** Resource directory path (e.g., "003-Resource") */
  resource: z.string().default(DEFAULT_PARA_DIRS.resource),
  /** Archive directory path (e.g., "004-Archive") */
  archive: z.string().default(DEFAULT_PARA_DIRS.archive),
  /** Daily notes directory path (e.g., "009-Daily") */
  daily: z.string().default(DEFAULT_PARA_DIRS.daily)
})

export type ParaConfig = z.infer<typeof paraConfigSchema>

// ============================================================================
// RPC Schemas
// ============================================================================

/** Get PARA config - no input needed, uses active vault */
export const paraGetConfigInputSchema = z.object({}).optional()

export const paraGetConfigResultSchema = paraConfigSchema

/** Update PARA config */
export const paraUpdateConfigInputSchema = z.object({
  config: paraConfigSchema.partial()
})

export const paraUpdateConfigResultSchema = paraConfigSchema

/** Detect PARA directories from vault */
export const paraDetectInputSchema = z.object({}).optional()

export const paraDetectResultSchema = z.object({
  detected: paraConfigSchema.partial(),
  directories: z.array(z.string())
})

// ============================================================================
// Type Exports
// ============================================================================

export type ParaGetConfigInput = z.infer<typeof paraGetConfigInputSchema>
export type ParaGetConfigResult = z.infer<typeof paraGetConfigResultSchema>
export type ParaUpdateConfigInput = z.infer<typeof paraUpdateConfigInputSchema>
export type ParaUpdateConfigResult = z.infer<typeof paraUpdateConfigResultSchema>
export type ParaDetectInput = z.infer<typeof paraDetectInputSchema>
export type ParaDetectResult = z.infer<typeof paraDetectResultSchema>
