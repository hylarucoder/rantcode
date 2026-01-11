import { z } from 'zod'

/** Agent 信息 */
export const agentInfoSchema = z.object({
  /** Agent 文件名（不含 .md 扩展名） */
  id: z.string(),
  /** Agent 名称 (from frontmatter) */
  name: z.string(),
  /** Agent 描述 (from frontmatter) */
  description: z.string(),
  /** Agent 类型 (project | user | builtin) */
  scope: z.enum(['project', 'user', 'builtin']),
  /** Agent 配置 */
  config: z.object({
    /** 模型 (sonnet | opus | haiku | inherit) */
    model: z.string().optional(),
    /** 可用工具列表 */
    tools: z.array(z.string()).optional(),
    /** 权限模式 */
    permissionMode: z.string().optional(),
    /** 预加载的 skills */
    skills: z.array(z.string()).optional()
  }).optional(),
  /** Agent system prompt (不含 frontmatter) */
  systemPrompt: z.string(),
  /** Agent 完整内容 */
  content: z.string()
})

export type AgentInfo = z.infer<typeof agentInfoSchema>

/** Agents 列表响应 */
export const agentsListSchema = z.array(agentInfoSchema)

export type AgentsList = z.infer<typeof agentsListSchema>
