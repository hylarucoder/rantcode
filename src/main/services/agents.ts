import * as fs from 'node:fs/promises'
import * as os from 'node:os'
import * as path from 'node:path'

import type { AgentInfo } from '@shared/orpc/schemas'

import { loggerService } from './logger'
import { parseFrontmatter, parseStringList } from './utils/frontmatter'

const USER_AGENTS_DIR = path.join(os.homedir(), '.claude', 'agents')
const log = loggerService.child('agents')

interface AgentFrontmatter {
  name?: string
  description?: string
  model?: string
  tools?: string | string[]
  permissionMode?: string
  skills?: string | string[]
}

/**
 * Build markdown content with frontmatter for an agent
 */
function buildAgentContent(agent: {
  name: string
  description: string
  systemPrompt: string
  config?: {
    model?: string
    tools?: string[]
    permissionMode?: string
    skills?: string[]
  }
}): string {
  const frontmatter: Record<string, string> = {
    name: agent.name,
    description: agent.description
  }

  if (agent.config?.model) frontmatter.model = agent.config.model
  if (agent.config?.tools?.length) frontmatter.tools = agent.config.tools.join(', ')
  if (agent.config?.permissionMode) frontmatter.permissionMode = agent.config.permissionMode
  if (agent.config?.skills?.length) frontmatter.skills = agent.config.skills.join(', ')

  const yamlLines = Object.entries(frontmatter).map(function ([key, value]) {
    return `${key}: ${value}`
  })
  const yaml = yamlLines.join('\n')

  return `---\n${yaml}\n---\n\n${agent.systemPrompt}`
}

/**
 * Read agents from a directory
 */
async function readAgentsFromDir(dir: string, scope: 'project' | 'user'): Promise<AgentInfo[]> {
  const agents: AgentInfo[] = []

  try {
    const entries = await fs.readdir(dir, { withFileTypes: true })
    log.debug('reading agents', { scope, dir, count: entries.length })

    for (const entry of entries) {
      // Only process .md files, skip hidden files
      if (!entry.isFile() || entry.name.startsWith('.') || !entry.name.endsWith('.md')) {
        continue
      }

      const agentPath = path.join(dir, entry.name)
      try {
        const content = await fs.readFile(agentPath, 'utf-8')
        const { data, body } = parseFrontmatter<AgentFrontmatter>(content)

        if (!data) {
          log.debug('no frontmatter found', { file: entry.name })
          continue
        }

        if (!data.name) {
          log.debug('no name in frontmatter', { file: entry.name })
          continue
        }

        agents.push({
          id: entry.name.replace(/\.md$/, ''),
          name: data.name,
          description: data.description || '',
          scope,
          config: {
            model: data.model,
            tools: parseStringList(data.tools),
            permissionMode: data.permissionMode,
            skills: parseStringList(data.skills)
          },
          systemPrompt: body,
          content
        })
        log.debug('loaded agent', { name: data.name, file: entry.name })
      } catch (err) {
        log.error('error reading agent', { file: entry.name, error: (err as Error).message })
      }
    }
  } catch {
    log.debug('directory not readable', { dir })
  }

  return agents
}

export class AgentsService {
  private projectAgentsDir: string | null = null

  /**
   * Set the project directory for loading project-level agents
   */
  setProjectDir(projectDir: string) {
    this.projectAgentsDir = path.join(projectDir, '.claude', 'agents')
    log.debug('project agents dir set', { dir: this.projectAgentsDir })
  }

  /**
   * List all agents from project and user directories
   */
  async list(): Promise<AgentInfo[]> {
    log.debug('listing agents', { userDir: USER_AGENTS_DIR, projectDir: this.projectAgentsDir })
    const agents: AgentInfo[] = []

    // Load user agents
    const userAgents = await readAgentsFromDir(USER_AGENTS_DIR, 'user')
    agents.push(...userAgents)

    // Load project agents (if project dir is set)
    if (this.projectAgentsDir) {
      const projectAgents = await readAgentsFromDir(this.projectAgentsDir, 'project')
      agents.push(...projectAgents)
    }

    // Sort: project agents first, then by name
    return agents.sort(function (a, b) {
      if (a.scope !== b.scope) {
        return a.scope === 'project' ? -1 : 1
      }
      return a.name.localeCompare(b.name)
    })
  }

  /**
   * Get a specific agent by ID
   */
  async get(id: string): Promise<AgentInfo | null> {
    const agents = await this.list()
    return (
      agents.find(function (a) {
        return a.id === id
      }) ?? null
    )
  }

  /**
   * Get target directory for a given scope
   */
  private getTargetDir(scope: 'project' | 'user'): string {
    if (scope === 'project') {
      return this.projectAgentsDir ?? USER_AGENTS_DIR
    }
    return USER_AGENTS_DIR
  }

  /**
   * Create a new agent
   */
  async create(agent: {
    id: string
    name: string
    description: string
    systemPrompt: string
    config?: {
      model?: string
      tools?: string[]
      permissionMode?: string
      skills?: string[]
    }
    scope: 'project' | 'user'
  }): Promise<void> {
    const targetDir = this.getTargetDir(agent.scope)
    await fs.mkdir(targetDir, { recursive: true })

    const filePath = path.join(targetDir, `${agent.id}.md`)
    const content = buildAgentContent(agent)
    await fs.writeFile(filePath, content, 'utf-8')
  }

  /**
   * Update an existing agent
   */
  async update(id: string, updates: Partial<AgentInfo>): Promise<void> {
    const agent = await this.get(id)
    if (!agent) {
      throw new Error(`Agent ${id} not found`)
    }

    const targetDir = this.getTargetDir(agent.scope as 'project' | 'user')
    const filePath = path.join(targetDir, `${id}.md`)

    const content = buildAgentContent({
      name: updates.name || agent.name,
      description: updates.description || agent.description,
      systemPrompt: updates.systemPrompt ?? agent.systemPrompt,
      config: updates.config || agent.config
    })

    await fs.writeFile(filePath, content, 'utf-8')
  }

  /**
   * Delete an agent
   */
  async delete(id: string): Promise<void> {
    const agent = await this.get(id)
    if (!agent) {
      throw new Error(`Agent ${id} not found`)
    }

    if (agent.scope === 'builtin') {
      throw new Error(`Cannot delete built-in agent ${id}`)
    }

    const targetDir = this.getTargetDir(agent.scope as 'project' | 'user')
    const filePath = path.join(targetDir, `${id}.md`)
    await fs.unlink(filePath)
  }
}

export const agentsService = new AgentsService()
