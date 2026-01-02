import { z } from 'zod'

/** Command 信息 */
export const commandInfoSchema = z.object({
  /** Command 文件名（不含 .md 扩展名） */
  id: z.string(),
  /** Command 名称 (from frontmatter) */
  name: z.string(),
  /** Command 描述 (from frontmatter) */
  description: z.string(),
  /** Command 类型 (project | user) */
  scope: z.enum(['project', 'user']),
  /** 参数提示 (from frontmatter) */
  argumentHint: z.string().optional(),
  /** Command 完整内容 */
  content: z.string()
})

export type CommandInfo = z.infer<typeof commandInfoSchema>

/** Commands 列表响应 */
export const commandsListSchema = z.array(commandInfoSchema)

export type CommandsList = z.infer<typeof commandsListSchema>
