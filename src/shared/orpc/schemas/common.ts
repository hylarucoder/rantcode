import { z } from 'zod'
import { FS_BASE_KEYS } from '../../constants'

export const baseKeySchema = z.union([
  z.literal(FS_BASE_KEYS.PROJECT_ROOT),
  z.literal(FS_BASE_KEYS.RANTNOTE),
  z.literal(FS_BASE_KEYS.EMPTY)
])

export const healthResponseSchema = z.object({
  status: z.string()
})

export const okResponseSchema = z.object({ ok: z.boolean() })

// ============================================================================
// Inferred Types
// ============================================================================

/** 健康检查响应 */
export type HealthResponse = z.infer<typeof healthResponseSchema>
