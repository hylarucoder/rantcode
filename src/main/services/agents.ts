import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import * as os from 'node:os'
import * as yaml from 'js-yaml'
import type { AgentInfo } from '@shared/orpc/schemas'

const USER_AGENTS_DIR = path.join(os.homedir(), '.claude', 'agents')

/**
 * Parse frontmatter from agent markdown content
 */
function parseAgentFrontmatter(content: string) {
  const frontmatterMatch = content.match(/^---\s*\n([\s\S]*?)\n---/)
  if (!frontmatterMatch) {
    return null
  }

  try {
    const frontmatter = yaml.load(frontmatterMatch[1]) as any
    return frontmatter
  } catch {
    return null
  }
}

/**
 * Parse tools field from frontmatter (comma-separated string or array)
 */
function parseTools(tools: any): string[] | undefined {
  if (!tools) return undefined
  if (Array.isArray(tools)) return tools
  if (typeof tools === 'string') {
    return tools.split(',').map(t => t.trim()).filter(Boolean)
  }
  return undefined
}

/**
 * Parse skills field from frontmatter (comma-separated string or array)
 */
function parseSkills(skills: any): string[] | undefined {
  if (!skills) return undefined
  if (Array.isArray(skills)) return skills
  if (typeof skills === 'string') {
    return skills.split(',').map(s => s.trim()).filter(Boolean)
  }
  return undefined
}

/**
 * Read agents from a directory
 */
async function readAgentsFromDir(dir: string, scope: 'project' | 'user'): Promise<AgentInfo[]> {
  const agents: AgentInfo[] = []

  try {
    const entries = await fs.readdir(dir, { withFileTypes: true })
    console.log(`[AgentsService] Reading ${scope} agents from ${dir}:`, entries.length, 'entries')

    for (const entry of entries) {
      // Only process .md files, skip hidden files
      if (!entry.isFile() || entry.name.startsWith('.') || !entry.name.endsWith('.md')) {
        console.log(`[AgentsService] Skipping entry:`, entry.name)
        continue
      }

      const agentPath = path.join(dir, entry.name)
      try {
        const content = await fs.readFile(agentPath, 'utf-8')
        const frontmatter = parseAgentFrontmatter(content)

        if (!frontmatter) {
          console.log(`[AgentsService] No frontmatter found in:`, entry.name)
          continue
        }

        if (!frontmatter.name) {
          console.log(`[AgentsService] No name in frontmatter for:`, entry.name)
          continue
        }

        const systemPrompt = content.replace(/^---\s*\n[\s\S]*?\n---\s*\n/, '')

        agents.push({
          id: entry.name.replace(/\.md$/, ''),
          name: frontmatter.name,
          description: frontmatter.description || '',
          scope,
          config: {
            model: frontmatter.model,
            tools: parseTools(frontmatter.tools),
            permissionMode: frontmatter.permissionMode,
            skills: parseSkills(frontmatter.skills)
          },
          systemPrompt,
          content
        })
        console.log(`[AgentsService] Loaded agent:`, frontmatter.name, `(${entry.name})`)
      } catch (err) {
        console.error(`[AgentsService] Error reading ${entry.name}:`, err)
      }
    }
  } catch (err) {
    console.log(`[AgentsService] Directory ${dir} does not exist or cannot be read`)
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
    console.log('[AgentsService] Project agents dir set to:', this.projectAgentsDir)
  }

  /**
   * List all agents from project and user directories
   */
  async list(): Promise<AgentInfo[]> {
    console.log('[AgentsService] Listing agents...')
    console.log('[AgentsService] User agents dir:', USER_AGENTS_DIR)
    console.log('[AgentsService] Project agents dir:', this.projectAgentsDir)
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
