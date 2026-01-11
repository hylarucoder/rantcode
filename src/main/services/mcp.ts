import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import * as os from 'node:os'
import type { McpServerInfo, McpConfig } from '@shared/orpc/schemas'

const USER_MCP_CONFIG_PATH = path.join(os.homedir(), '.config', 'claude', 'mcp.json')

export class McpService {
  private projectMcpConfigPath: string | null = null

  /**
   * Set the project directory for loading project-level MCP config
   */
  setProjectDir(projectDir: string) {
    this.projectMcpConfigPath = path.join(projectDir, '.claude', 'mcp.json')
  }

  /**
   * Read MCP config from a file
   */
  private async readConfig(configPath: string): Promise<McpConfig | null> {
    try {
      const content = await fs.readFile(configPath, 'utf-8')
      const parsed = JSON.parse(content)

      // Transform to our schema format
      // Claude Code format: { mcpServers: { "server-name": { ...config } } }
      if (parsed.mcpServers && typeof parsed.mcpServers === 'object') {
        return parsed as McpConfig
      }

      return null
    } catch {
      return null
    }
  }

  /**
   * Convert MCP config to server info list
   */
  private configToServerList(config: McpConfig, scope: 'project' | 'user'): McpServerInfo[] {
    const servers: McpServerInfo[] = []

    for (const [name, serverConfig] of Object.entries(config.mcpServers)) {
      servers.push({
        id: name,
        name,
        description: serverConfig.command || serverConfig.url,
        scope,
        transport: serverConfig.transport,
        command: serverConfig.command,
        args: serverConfig.args,
        env: serverConfig.env,
        url: serverConfig.url,
        enabled: true,
        status: 'disconnected'
      })
    }

    return servers
  }

  /**
   * List all MCP servers from project and user configs
   */
  async list(): Promise<McpServerInfo[]> {
    const servers: McpServerInfo[] = []

    // Load user config
    const userConfig = await this.readConfig(USER_MCP_CONFIG_PATH)
    if (userConfig) {
      servers.push(...this.configToServerList(userConfig, 'user'))
    }

    // Load project config
    if (this.projectMcpConfigPath) {
      const projectConfig = await this.readConfig(this.projectMcpConfigPath)
      if (projectConfig) {
        servers.push(...this.configToServerList(projectConfig, 'project'))
      }
    }

    // Sort: project servers first, then by name
    return servers.sort((a, b) => {
      if (a.scope !== b.scope) {
        return a.scope === 'project' ? -1 : 1
      }
      return a.name.localeCompare(b.name)
    })
  }

  /**
   * Get a specific server by ID
   */
  async get(id: string): Promise<McpServerInfo | null> {
    const servers = await this.list()
    return servers.find(s => s.id === id) || null
  }

  /**
   * Create or update an MCP server
   */
  async upsert(server: {
    id: string
    name: string
    transport: 'stdio' | 'sse'
    command?: string
    args?: string[]
    env?: Record<string, string>
    url?: string
    scope: 'project' | 'user'
  }): Promise<void> {
    const targetPath = server.scope === 'project'
      ? (this.projectMcpConfigPath || USER_MCP_CONFIG_PATH)
      : USER_MCP_CONFIG_PATH

    // Read existing config or create new
    let config = await this.readConfig(targetPath)
    if (!config) {
      config = { mcpServers: {} }
    }

    // Update server config
    config.mcpServers[server.id] = {
      transport: server.transport,
      command: server.command,
      args: server.args,
      env: server.env,
      url: server.url
    }

    // Ensure directory exists
    await fs.mkdir(path.dirname(targetPath), { recursive: true })

    // Write config
    await fs.writeFile(targetPath, JSON.stringify(config, null, 2), 'utf-8')
  }

  /**
   * Delete an MCP server
   */
  async delete(id: string, scope: 'project' | 'user'): Promise<void> {
    const targetPath = scope === 'project'
      ? (this.projectMcpConfigPath || USER_MCP_CONFIG_PATH)
      : USER_MCP_CONFIG_PATH

    const config = await this.readConfig(targetPath)
    if (!config || !config.mcpServers[id]) {
      throw new Error(`Server ${id} not found`)
    }

    delete config.mcpServers[id]

    // Write updated config
    await fs.writeFile(targetPath, JSON.stringify(config, null, 2), 'utf-8')
  }

  /**
   * Test an MCP server connection
   */
  async test(id: string): Promise<{ success: boolean; error?: string; tools?: any[] }> {
    const server = await this.get(id)
    if (!server) {
      return { success: false, error: 'Server not found' }
    }

    // TODO: Implement actual MCP connection testing
    // This would involve spawning the server process and calling the tools/list endpoint
    return {
      success: true,
      tools: []
    }
  }
}

export const mcpService = new McpService()
