import { z } from 'zod'

/** MCP 服务器配置 */
export const mcpServerConfigSchema = z.object({
  /** 服务器唯一标识 */
  id: z.string(),
  /** MCP 服务器类型 (stdio | sse) */
  transport: z.enum(['stdio', 'sse']),
  /** 命令和参数 (stdio 类型) */
  command: z.string().optional(),
  args: z.array(z.string()).optional(),
  env: z.record(z.string(), z.string()).optional(),
  /** URL (sse 类型) */
  url: z.string().optional(),
  /** 是否启用 */
  enabled: z.boolean().default(true)
})

export type McpServerConfig = z.infer<typeof mcpServerConfigSchema>

/** MCP 服务器信息 (包含运行时状态) */
export const mcpServerInfoSchema = mcpServerConfigSchema.extend({
  /** 服务器名称 */
  name: z.string(),
  /** 服务器描述 */
  description: z.string().optional(),
  /** 服务器作用域 (project | user) */
  scope: z.enum(['project', 'user']),
  /** 可用工具列表 */
  tools: z.array(z.object({
    name: z.string(),
    description: z.string().optional()
  })).optional(),
  /** 可用资源列表 */
  resources: z.array(z.object({
    uri: z.string(),
    name: z.string(),
    description: z.string().optional()
  })).optional(),
  /** 连接状态 */
  status: z.enum(['disconnected', 'connecting', 'connected', 'error']).optional(),
  /** 错误信息 */
  error: z.string().optional()
})

export type McpServerInfo = z.infer<typeof mcpServerInfoSchema>

/** MCP 配置文件格式 */
export const mcpConfigSchema = z.object({
  /** MCP 服务器列表 */
  mcpServers: z.record(z.string(), z.object({
    transport: z.enum(['stdio', 'sse']),
    command: z.string().optional(),
    args: z.array(z.string()).optional(),
    env: z.record(z.string(), z.string()).optional(),
    url: z.string().optional()
  }))
})

export type McpConfig = z.infer<typeof mcpConfigSchema>

/** MCP 服务器列表响应 */
export const mcpServersListSchema = z.array(mcpServerInfoSchema)

export type McpServersList = z.infer<typeof mcpServersListSchema>
