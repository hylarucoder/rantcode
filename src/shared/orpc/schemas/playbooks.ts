import { z } from 'zod'

/** Playbook 信息 */
export const playbookInfoSchema = z.object({
  /** Playbook 目录名 */
  id: z.string(),
  /** Playbook 名称 (from frontmatter) */
  name: z.string(),
  /** Playbook 描述 (from frontmatter) */
  description: z.string(),
  /** 作用域: user (~/.claude/playbooks) 或 project (.claude/playbooks) */
  scope: z.enum(['user', 'project']),
  /** 图标 (emoji or icon name) */
  icon: z.string().optional(),
  /** 结构化输出 JSON Schema (可选) */
  outputSchema: z.any().optional(),
  /** PLAYBOOK.md 完整内容 */
  content: z.string()
})

export type PlaybookInfo = z.infer<typeof playbookInfoSchema>

/** Playbooks 列表响应 */
export const playbooksListSchema = z.array(playbookInfoSchema)

export type PlaybooksList = z.infer<typeof playbooksListSchema>
