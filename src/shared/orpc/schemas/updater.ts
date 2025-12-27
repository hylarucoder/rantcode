import { z } from 'zod'

/**
 * 更新状态 schema
 */
export const updateStateSchema = z.object({
  status: z.enum([
    'idle',
    'checking',
    'available',
    'not-available',
    'downloading',
    'downloaded',
    'error'
  ]),
  progress: z.number().optional(),
  info: z
    .object({
      version: z.string(),
      releaseDate: z.string().optional(),
      releaseNotes: z.string().optional()
    })
    .optional(),
  error: z.string().optional()
})

export type UpdateState = z.infer<typeof updateStateSchema>

/**
 * 更新信息 schema（包含渠道和当前版本）
 */
export const updateInfoSchema = z.object({
  channel: z.enum(['stable', 'nightly']),
  currentVersion: z.string(),
  state: updateStateSchema
})

export type UpdateInfo = z.infer<typeof updateInfoSchema>
