/**
 * Agent 配置 - 用户可配置的 AI 助手
 *
 * 使用 Zod-first 模式：Schema 定义在 @shared/schemas/agents.ts
 */

import { getPrompt } from './prompts'
import {
  agentCapabilitySchema,
  presetAgentIdSchema,
  agentConfigSchema,
  agentUIConfigSchema,
  type AgentCapability,
  type PresetAgentId,
  type AgentConfig,
  type AgentUIConfig
} from './schemas/agents'

export {
  agentCapabilitySchema,
  presetAgentIdSchema,
  agentConfigSchema,
  agentUIConfigSchema,
  type AgentCapability,
  type PresetAgentId,
  type AgentConfig,
  type AgentUIConfig
}

/** 预设 Agent 列表 */
export const PRESET_AGENTS: AgentConfig[] = [
  {
    id: 'general',
    name: '通用助手',
    description: '通用开发助手，无特定职责约束',
    systemPrompt: '',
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
  const preset = getPresetAgent(id)
  if (preset) return preset
  return customAgents?.find((a) => a.id === id)
}

/** 构建带有 Agent System Prompt 的完整 Prompt */
export function buildAgentPrompt(agent: AgentConfig, userPrompt: string): string {
  if (!agent.systemPrompt) {
    return userPrompt
  }
  return `${agent.systemPrompt}\n\n---\n\n${userPrompt}`
}
