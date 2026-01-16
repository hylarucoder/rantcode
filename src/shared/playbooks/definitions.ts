/**
 * Playbook 定义
 *
 * 直接在代码中定义 Playbooks，每个 Playbook 包含：
 * - prompt: 发给 Agent 的 prompt
 * - outputSchema: 结构化输出的 JSON Schema
 * - agents: 可选的 subagents
 */

// Agent 定义类型（从 OpenCode SDK 迁移后使用本地定义）
export interface AgentDefinition {
  description: string
  prompt?: string
  tools?: string[]
  model?: string
}

// ============ Code Review Playbook ============

export interface CodeReviewIssue {
  severity: 'low' | 'medium' | 'high' | 'critical'
  category: 'bug' | 'security' | 'performance' | 'style'
  file: string
  line?: number
  description: string
  suggestion?: string
}

export interface CodeReviewResult {
  issues: CodeReviewIssue[]
  summary: string
  overallScore: number
}

export const CODE_REVIEW_SCHEMA = {
  type: 'object',
  properties: {
    issues: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          severity: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
          category: { type: 'string', enum: ['bug', 'security', 'performance', 'style'] },
          file: { type: 'string' },
          line: { type: 'number' },
          description: { type: 'string' },
          suggestion: { type: 'string' }
        },
        required: ['severity', 'category', 'file', 'description']
      }
    },
    summary: { type: 'string' },
    overallScore: { type: 'number' }
  },
  required: ['issues', 'summary', 'overallScore']
}

export const CODE_REVIEW_SUBAGENTS: Record<string, AgentDefinition> = {
  'security-scanner': {
    description: 'Deep security analysis for vulnerabilities',
    prompt: `You are a security expert. Scan for:
- Injection vulnerabilities (SQL, XSS, command injection)
- Authentication and authorization flaws
- Sensitive data exposure
- Insecure dependencies`,
    tools: ['Read', 'Grep', 'Glob'],
    model: 'sonnet'
  }
}

// ============ Playbook Registry ============

export interface PlaybookDefinition {
  id: string
  name: string
  description: string
  icon: string
  /** Prompt 模板，使用 {{directory}} 等占位符 */
  promptTemplate: string
  /** 结构化输出 schema */
  outputSchema?: Record<string, unknown>
  /** 允许的工具 */
  allowedTools: string[]
  /** 子代理 */
  agents?: Record<string, AgentDefinition>
}

export const PLAYBOOKS: PlaybookDefinition[] = [
  {
    id: 'code-review',
    name: 'Code Review',
    description: '全面代码审查：Bug、安全、性能、风格',
    icon: 'search',
    promptTemplate: `Perform a thorough code review of {{directory}}.

Analyze all source files for:
1. Bugs and potential runtime errors
2. Security vulnerabilities
3. Performance issues
4. Code quality and maintainability

Be specific with file paths and line numbers where possible.`,
    outputSchema: CODE_REVIEW_SCHEMA,
    allowedTools: ['Read', 'Glob', 'Grep', 'Task'],
    agents: CODE_REVIEW_SUBAGENTS
  }
]

export function getPlaybookById(id: string): PlaybookDefinition | undefined {
  return PLAYBOOKS.find((p) => p.id === id)
}
