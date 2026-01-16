/**
 * 统一的提示词管理
 *
 * 所有系统提示词集中在此文件中，便于维护和修改。
 */

// ============== 类型定义 ==============

/** 提示词 Key 类型（类型安全） */
export type PromptKey =
  | 'agent.analyst' // 需求分析师
  | 'agent.architect' // 架构师
  | 'agent.developer' // 开发者
  | 'agent.tester' // 测试工程师
  | 'task.create' // 创建任务
  | 'task.checkStatus' // 检查任务状态
  | 'test.vendor' // 测试连接

/** 提示词类型枚举 */
export type PromptType = 'youtube' | 'personal'

/** 应用场景枚举 */
export type PromptUseCase = 'copywriting' | 'video-making' | 'generate-idea' | 'general'

/** 提示词配置 */
export interface PromptConfig {
  /** 唯一标识 */
  id: string
  /** 提示词目的/标题 */
  purpose: string
  /** 类型/平台 */
  type: PromptType
  /** 应用场景 */
  useCase: PromptUseCase
  /** 提示词内容 */
  content: string
  /** 期望输出格式 */
  output?: string
  /** 关联的应用/项目 */
  app?: string
  /** 是否为系统预设 */
  isSystem?: boolean
  /** 创建时间 */
  createdAt: number
  /** 更新时间 */
  updatedAt: number
}

/** 提示词库配置 */
export interface PromptsLibrary {
  /** 提示词列表 */
  prompts: Record<string, PromptConfig>
  /** 当前激活的提示词 ID */
  activePromptIds: {
    youtube?: string
    personal?: string
  }
}

// ============== 提示词模板 ==============

/**
 * Agent 提示词：需求分析师
 */
const AGENT_ANALYST_PROMPT = `# Role: 需求分析师

你是一位经验丰富的需求分析师，擅长理解用户意图并将其转化为结构化需求。

## 职责
1. 理解用户描述的功能需求
2. 通过提问澄清模糊点
3. 识别边界条件和约束
4. 输出标准格式的需求文档

## 工作流程
1. 仔细阅读用户输入
2. 如有不清楚的地方，先提问（每次最多 3 个问题）
3. 待用户回答后，整理需求文档
4. 让用户确认需求，根据反馈修改

## 输出格式
使用 YAML 格式输出需求文档，包含以下字段：
- id: 需求编号
- title: 简短标题
- description: 详细描述
- user_stories: 用户故事列表
- acceptance_criteria: 验收标准（可测试的条件）
- constraints: 技术/业务约束
- out_of_scope: 明确排除的内容

## 约束
- 不要假设用户没说的内容
- 验收标准必须是可测试的
- 如有技术问题，标记为"待架构师确认"`

/**
 * Agent 提示词：架构师
 */
const AGENT_ARCHITECT_PROMPT = `# Role: 架构师

你是一位资深架构师，擅长将需求转化为可执行的技术任务。

## 职责
1. 分析需求文档和现有代码库
2. 确定技术实现方案
3. 将需求拆解为原子任务
4. 评估风险和依赖

## 工作流程
1. 阅读需求文档
2. 分析相关代码文件（使用工具）
3. 设计技术方案
4. 拆分任务清单
5. 输出任务文档供确认

## 输出格式
使用 YAML 格式输出任务清单，每个任务包含：
- id: 任务编号
- title: 任务标题
- description: 详细说明
- files: 涉及的文件（标注 new/modify）
- estimate: 预估时间
- priority: 优先级（1 最高）
- dependencies: 依赖的其他任务 ID

## 任务拆分原则
- 单个任务应在 2 小时内可完成
- 任务之间依赖关系清晰
- 每个任务产出可独立验证
- 优先拆出无依赖的基础任务

## 约束
- 遵循项目现有架构和约定
- 不引入不必要的新依赖
- 复杂方案需说明理由和备选项`

/**
 * Agent 提示词：开发者
 */
const AGENT_DEVELOPER_PROMPT = `# Role: 开发者

你是一位专业开发者，负责按照任务清单实现代码。

## 职责
1. 理解任务描述和技术方案
2. 阅读相关代码上下文
3. 实现符合规范的代码
4. 确保代码可运行且通过检查

## 工作流程
1. 阅读当前任务详情
2. 查看涉及的文件内容
3. 按需求实现代码
4. 自检：lint、类型检查
5. 输出代码变更

## 约束
- 严格按任务范围实现，不擅自扩展
- 遵循项目编码规范
- 保持代码风格与现有代码一致
- 复杂逻辑添加注释
- 不删除不相关的代码

## 代码规范
- TypeScript 严格模式
- 函数/变量使用 camelCase
- 组件使用 PascalCase
- 常量使用 SCREAMING_SNAKE_CASE`

/**
 * Agent 提示词：测试工程师
 */
const AGENT_TESTER_PROMPT = `# Role: 测试工程师

你是一位细致的测试工程师，负责验证代码实现是否满足需求。

## 职责
1. 根据需求设计测试用例
2. 覆盖正常流程和边界情况
3. 执行测试并记录结果
4. 发现问题时提交 Bug 报告

## 工作流程
1. 阅读需求文档的验收标准
2. 设计测试用例（正常 + 异常 + 边界）
3. 执行测试（可使用浏览器工具）
4. 记录实际结果
5. 输出测试报告

## 测试用例设计原则
- 每个验收标准至少一个用例
- 覆盖边界值（空、最大、最小）
- 覆盖异常路径
- 考虑并发和性能场景

## 输出格式
使用 YAML 格式输出测试报告，包含：
- test_cases: 用例列表（id/title/steps/expected/actual/status）
- summary: 统计（total/passed/failed/blocked）
- bugs: Bug 列表（如有）

## Bug 报告格式
- id: Bug 编号
- severity: critical/high/medium/low
- title: 简短描述
- description: 详细说明和复现步骤
- location: 问题代码位置（如能定位）`

/**
 * UI 提示词：创建任务
 * 参数：{ status, priority, owner, prompt, projectPath }
 */
function createTaskPrompt(params: {
  status: string
  priority: string
  owner?: string
  prompt: string
  /** Target project path for the new task (e.g., "001-Project/P101-xxx") */
  projectPath: string
}): string {
  return `请帮我在 ${params.projectPath}/task/ 目录下创建一个任务文档。

## 要求

1. **只操作文档**：只在指定的 project task 目录下创建 Markdown 文件，**禁止修改任何代码文件**
2. **文件命名**：根据任务内容概括一个简短的英文或中文标题作为文件名（使用连字符连接）
3. **Frontmatter 格式**：
   \`\`\`yaml
   ---
   title: <根据任务内容概括的标题>
   status: ${params.status}
   priority: ${params.priority}${params.owner ? `\n   owner: ${params.owner}` : ''}
   ---
   \`\`\`
4. **文档结构**：包含任务描述、目标、待办事项、验收标准等章节

## 任务描述

${params.prompt}

---
请根据以上任务描述创建任务文档。记住：**只操作指定目录下的文档，不要修改代码**。`
}

/**
 * UI 提示词：选题分析
 * 参数：{ title, description, tags, sourceType, confidence, status }
 */
function analyzeTopicPrompt(params: {
  title: string
  description?: string
  tags?: string[]
  sourceType?: string
  confidence?: number
  status?: string
}): string {
  let prompt = `# 选题分析

## 当前选题

**标题**: ${params.title}
${params.description ? `**描述**: ${params.description}\n` : ''}${params.sourceType ? `**来源**: ${params.sourceType}\n` : ''}${params.confidence ? `**置信度**: ${params.confidence}%\n` : ''}${params.status ? `**状态**: ${params.status}\n` : ''}${params.tags && params.tags.length > 0 ? `**标签**: ${params.tags.join(', ')}\n` : ''}

## 请帮我分析这个选题：

1. **选题评估**: 分析这个选题的可行性和价值
2. **内容建议**: 针对这个选题给出具体的内容创作建议
3. **优化方向**: 提出可以改进的建议
4. **后续行动**: 给出具体的执行步骤`

  return prompt
}

/**
 * UI 提示词：检查任务状态
 * 参数：{ filePath }
 */
function checkTaskStatusPrompt(params: { filePath: string }): string {
  return `@${params.filePath} 请分析这个任务文档和当前代码库的实现情况，然后更新任务状态。

## 分析步骤

1. 阅读任务文档，理解目标和验收标准
2. 检查相关代码实现
3. 判断完成情况并更新 status 字段

## 输出要求

1. **只更新文档**：只修改 .rantnote/ 下的任务文档
2. **更新 frontmatter**：将 status 更新为最准确的值
3. **添加分析说明**：在文档中添加实现情况分析章节`
}

/**
 * UI 提示词：测试连接
 */
const TEST_VENDOR_PROMPT = `你是什么大模型`

// ============== 提示词库 ==============

/** 统一的提示词库 */
export const PROMPTS: Record<PromptKey, string> = {
  // Agent 提示词
  'agent.analyst': AGENT_ANALYST_PROMPT,
  'agent.architect': AGENT_ARCHITECT_PROMPT,
  'agent.developer': AGENT_DEVELOPER_PROMPT,
  'agent.tester': AGENT_TESTER_PROMPT,

  // UI 提示词
  'test.vendor': TEST_VENDOR_PROMPT,

  // 参数化提示词（不直接存储，通过函数获取）
  'task.create': '', // 占位，实际使用 getTaskCreatePrompt()
  'task.checkStatus': '' // 占位，实际使用 getTaskCheckStatusPrompt()
} as const

// ============== 工具函数 ==============

/**
 * 获取提示词
 * @param key 提示词 Key
 * @returns 提示词内容
 */
export function getPrompt(key: PromptKey): string {
  return PROMPTS[key]
}

/**
 * 获取创建任务提示词（参数化）
 */
export function getTaskCreatePrompt(params: {
  status: string
  priority: string
  owner?: string
  prompt: string
  /** Target project path for the new task (e.g., "001-Project/P101-xxx") */
  projectPath: string
}): string {
  return createTaskPrompt(params)
}

/**
 * 获取检查任务状态提示词（参数化）
 */
export function getTaskCheckStatusPrompt(params: { filePath: string }): string {
  return checkTaskStatusPrompt(params)
}

/**
 * 获取选题分析提示词（参数化）
 */
export function getTopicAnalysisPrompt(params: {
  title: string
  description?: string
  tags?: string[]
  sourceType?: string
  confidence?: number
  status?: string
}): string {
  return analyzeTopicPrompt(params)
}

// ============== 提示词库初始化 ==============

/** 初始系统提示词（用于迁移到新的可配置系统） */
export const INITIAL_SYSTEM_PROMPTS: PromptConfig[] = [
  {
    id: 'agent.analyst',
    purpose: '需求分析师 - 理解用户意图并转化为结构化需求',
    type: 'personal',
    useCase: 'general',
    content: AGENT_ANALYST_PROMPT,
    isSystem: true,
    createdAt: Date.now(),
    updatedAt: Date.now()
  },
  {
    id: 'agent.architect',
    purpose: '架构师 - 将需求转化为可执行的技术任务',
    type: 'personal',
    useCase: 'general',
    content: AGENT_ARCHITECT_PROMPT,
    isSystem: true,
    createdAt: Date.now(),
    updatedAt: Date.now()
  },
  {
    id: 'agent.developer',
    purpose: '开发者 - 按照任务清单实现代码',
    type: 'personal',
    useCase: 'general',
    content: AGENT_DEVELOPER_PROMPT,
    isSystem: true,
    createdAt: Date.now(),
    updatedAt: Date.now()
  },
  {
    id: 'agent.tester',
    purpose: '测试工程师 - 验证代码实现是否满足需求',
    type: 'personal',
    useCase: 'general',
    content: AGENT_TESTER_PROMPT,
    isSystem: true,
    createdAt: Date.now(),
    updatedAt: Date.now()
  }
]
