import { z } from 'zod'

/**
 * IPC 错误 payload schema
 * 用于主进程到渲染进程的错误通信
 */
export const ipcErrorPayloadSchema = z.object({
  label: z.string().optional(),
  stack: z.string().optional(),
  message: z.string().optional()
})

export type IpcErrorPayload = z.infer<typeof ipcErrorPayloadSchema>
