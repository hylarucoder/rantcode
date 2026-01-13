import { z } from 'zod'
import { VENDOR_CONFIG_KEYS } from '../../config/opencodeVendors'

// Providers config schemas
export const modelSchema = z.object({
  name: z.string().optional(),
  id: z.string().optional(),
  context_window: z.number().int().optional(),
  default_max_tokens: z.number().int().optional()
})

export const providerSchema = z.object({
  name: z.string().optional(),
  base_url: z.string().optional(),
  type: z.string().optional(),
  models: z.array(modelSchema).optional()
})

export const catalogSchema = z.record(z.string(), providerSchema)

// OpenCode vendor key schema - 从 VENDOR_CONFIG_KEYS 派生
const vendorConfigKeyValues = VENDOR_CONFIG_KEYS as [string, ...string[]]
export const vendorKeySchema = z.enum(['anthropic', ...vendorConfigKeyValues, 'custom'] as const)

export const vendorConfigSchema = z.object({
  id: z.string(),
  displayName: z.string().optional(),
  vendorKey: vendorKeySchema,
  binPath: z.string().min(1),
  args: z.array(z.string()).optional(),
  promptMode: z.union([z.literal('stdin'), z.literal('arg')]).default('stdin'),
  promptTemplate: z.string().optional(),
  envVars: z.record(z.string(), z.string()).default({}),
  modelPrimary: z.string().optional(),
  modelFast: z.string().optional(),
  active: z.boolean().optional(),
  lastTestAt: z.number().int().optional(),
  lastTestOk: z.boolean().optional()
})

export const vendorsCatalogSchema = z.record(z.string(), vendorConfigSchema)

export const vendorTestResultSchema = z.object({
  ok: z.boolean(),
  error: z.string().optional(),
  output: z.string().optional(),
  command: z.string().optional()
})

// Run OpenCode SDK once with a prompt
export const vendorRunInputSchema = z.object({
  config: vendorConfigSchema,
  prompt: z.string().min(1),
  token: z.string().optional()
})

// ============================================================================
// Inferred Types
// ============================================================================

/** Provider 配置 */
export type Catalog = z.infer<typeof catalogSchema>

/** Vendor 配置 */
export type VendorConfig = z.infer<typeof vendorConfigSchema>

/** Vendors 目录 */
export type VendorsCatalog = z.infer<typeof vendorsCatalogSchema>

/** Vendor Test Result */
export type VendorTestResult = z.infer<typeof vendorTestResultSchema>

/** OpenCode SDK Run Input */
export type VendorRunInput = z.infer<typeof vendorRunInputSchema>
