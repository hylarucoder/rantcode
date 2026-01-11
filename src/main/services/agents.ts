import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import * as os from 'node:os'
import type { AgentInfo } from '@shared/orpc/schemas'
import { parseFrontmatter, parseStringList } from './utils/frontmatter'
import { loggerService } from './loggerService'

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
    return agents.sort((a, b) => {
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
    return agents.find(a => a.id === id) || null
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
    const targetDir = agent.scope === 'project'
      ? (this.projectAgentsDir || USER_AGENTS_DIR)
      : USER_AGENTS_DIR

    // Ensure directory exists
    await fs.mkdir(targetDir, { recursive: true })

    const filePath = path.join(targetDir, `${agent.id}.md`)

    // Build frontmatter
    const frontmatter: Record<string, any> = {
      name: agent.name,
      description: agent.description
    }

    if (agent.config?.model) frontmatter.model = agent.config.model
    if (agent.config?.tools) frontmatter.tools = agent.config.tools.join(', ')
    if (agent.config?.permissionMode) frontmatter.permissionMode = agent.config.permissionMode
    if (agent.config?.skills) frontmatter.skills = agent.config.skills.join(', ')

    const content = `---\n${Object.entries(frontmatter)
      .map(([k, v]) => `${k}: ${v}`)
      .join('\n')}\n---\n\n${agent.systemPrompt}`

    await fs.writeFile(filePath, content, 'utf-8')
  }

  /**
   * Update an existing agent
   */
  async update(id: string, updates: Partial<AgentInfo>): Promise<void> {
    const agents = await this.list()
    const agent = agents.find(a => a.id === id)

    if (!agent) {
      throw new Error(`Agent ${id} not found`)
    }

    const targetDir = agent.scope === 'project'
      ? (this.projectAgentsDir!)
      : USER_AGENTS_DIR

    const filePath = path.join(targetDir, `${id}.md`)

    // Build updated content
    const frontmatter: Record<string, any> = {
      name: updates.name || agent.name,
      description: updates.description || agent.description
    }

    const config = updates.config || agent.config
    if (config?.model) frontmatter.model = config.model
    if (config?.tools) frontmatter.tools = config.tools.join(', ')
    if (config?.permissionMode) frontmatter.permissionMode = config.permissionMode
    if (config?.skills) frontmatter.skills = config.skills.join(', ')

    const systemPrompt = updates.systemPrompt !== undefined ? updates.systemPrompt : agent.systemPrompt

    const content = `---\n${Object.entries(frontmatter)
      .map(([k, v]) => `${k}: ${v}`)
      .join('\n')}\n---\n\n${systemPrompt}`

    await fs.writeFile(filePath, content, 'utf-8')
  }

  /**
   * Delete an agent
   */
  async delete(id: string): Promise<void> {
    const agents = await this.list()
    const agent = agents.find(a => a.id === id)

    if (!agent) {
      throw new Error(`Agent ${id} not found`)
    }

    // Don't allow deleting built-in agents
    if (agent.scope === 'builtin') {
      throw new Error(`Cannot delete built-in agent ${id}`)
    }

    const targetDir = agent.scope === 'project'
      ? (this.projectAgentsDir!)
      : USER_AGENTS_DIR

    const filePath = path.join(targetDir, `${id}.md`)
    await fs.unlink(filePath)
  }
}

export const agentsService = new AgentsService()
