/**
 * Agent 配置 - 用户可配置的 AI 助手
 *
 * Agent 是业务层的概念，定义：
 * - 职责和行为（通过 System Prompt）
 * - 允许的能力（读写文件、执行命令等）
 * - 默认使用的 Runner（底层执行器）
 *
 * Runner 是技术层的概念（见 runners.ts），负责实际调用 CLI 工具。
 *
 * 关系：Agent 通过 Runner 执行任务
 * 示例：「开发 Agent」使用「Claude Code」Runner 来实现代码
 *
 * 注意：所有提示词已迁移到 @/shared/prompts.ts
 */

import type { Runner } from './runners'
import { getPrompt } from './prompts'
import type { PromptKey } from './prompts'

/** Agent 能力枚举 */
export type AgentCapability =
  | 'read_file' // 读取文件
  | 'write_file' // 修改文件
  | 'execute_cmd' // 执行命令
  | 'browse_web' // 浏览器交互
  | 'search_code' // 搜索代码库

/** 预设 Agent ID */
export type PresetAgentId = 'analyst' | 'architect' | 'developer' | 'tester' | 'general'

/** Agent 配置 */
export interface AgentConfig {
  /** 唯一标识 */
  id: string
  /** 显示名称 */
  name: string
  /** 描述 */
  description?: string
  /** System Prompt - 定义 Agent 的行为 */
  systemPrompt: string
  /** 允许的能力 */
  capabilities: AgentCapability[]
  /** 默认使用的 Runner */
  defaultRunner?: Runner
  /** 期望产物格式（YAML schema，可选） */
  outputSchema?: string
  /** 是否为预设 Agent */
  isPreset?: boolean
}

/** 预设 Agent 列表 */
export const PRESET_AGENTS: AgentConfig[] = [
  {
    id: 'general',
    name: '通用助手',
    description: '通用开发助手，无特定职责约束',
    systemPrompt: '', // 空表示使用 Runner 默认行为
    capabilities: ['read_file', 'write_file', 'execute_cmd', 'search_code'],
    isPreset: true
  },
  {
    id: 'analyst',
    name: '需求分析 Agent',
    description: '理解用户意图，输出结构化需求',
    systemPrompt: getPrompt('agent.analyst'),
    capabilities: ['read_file', 'search_code'],
    isPreset: true
  },
  {
    id: 'architect',
    name: '架构 Agent',
    description: '将需求拆解为可执行任务，确定技术方案',
    systemPrompt: getPrompt('agent.architect'),
    capabilities: ['read_file', 'search_code'],
    isPreset: true
  },
  {
    id: 'developer',
    name: '开发 Agent',
    description: '按照任务清单实现代码',
    systemPrompt: getPrompt('agent.developer'),
    capabilities: ['read_file', 'write_file', 'execute_cmd', 'search_code'],
    isPreset: true
  },
  {
    id: 'tester',
    name: '测试 Agent',
    description: '验证实现是否满足需求',
    systemPrompt: getPrompt('agent.tester'),
    capabilities: ['read_file', 'execute_cmd', 'browse_web', 'search_code'],
    isPreset: true
  }
]

/** Agent UI 配置 - 用于选择器显示 */
export interface AgentUIConfig {
  value: string
  label: string
  description?: string
}

/** UI 选择器使用的 Agent 列表 */
export const AGENT_UI_LIST: AgentUIConfig[] = PRESET_AGENTS.map((a) => ({
  value: a.id,
  label: a.name,
  description: a.description
}))

/** 根据 ID 获取预设 Agent */
export function getPresetAgent(id: string): AgentConfig | undefined {
  return PRESET_AGENTS.find((a) => a.id === id)
}

/** 根据 ID 获取 Agent（支持自定义 Agent，后续扩展） */
export function getAgent(id: string, customAgents?: AgentConfig[]): AgentConfig | undefined {
  // 先查找预设
  const preset = getPresetAgent(id)
  if (preset) return preset
  // 再查找自定义
  return customAgents?.find((a) => a.id === id)
}

/**
 * 构建带有 Agent System Prompt 的完整 Prompt
 * @param agent Agent 配置
 * @param userPrompt 用户输入
 * @returns 完整的 prompt
 */
export function buildAgentPrompt(agent: AgentConfig, userPrompt: string): string {
  if (!agent.systemPrompt) {
    return userPrompt
  }
  return `${agent.systemPrompt}\n\n---\n\n${userPrompt}`
}
