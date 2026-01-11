import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import * as os from 'node:os'
import type { CommandInfo } from '@shared/orpc/schemas'

const USER_COMMANDS_DIR = path.join(os.homedir(), '.claude', 'commands')

/**
 * Parse frontmatter from command markdown content
 */
function parseCommandFrontmatter(content: string): {
  name?: string
  description?: string
  argumentHint?: string
} {
  const frontmatterMatch = content.match(/^---\s*\n([\s\S]*?)\n---/)
  if (!frontmatterMatch) {
    return {}
  }

  const frontmatter = frontmatterMatch[1]
  const nameMatch = frontmatter.match(/^name:\s*(.+)$/m)
  const descMatch = frontmatter.match(/^description:\s*(.+)$/m)
  const argHintMatch = frontmatter.match(/^argument-hint:\s*(.+)$/m)

  return {
    name: nameMatch?.[1]?.trim(),
    description: descMatch?.[1]?.trim(),
    argumentHint: argHintMatch?.[1]?.trim()
  }
}

/**
 * Read commands from a directory
 */
async function readCommandsFromDir(
  dir: string,
  scope: 'project' | 'user'
): Promise<CommandInfo[]> {
  const commands: CommandInfo[] = []

  try {
    const entries = await fs.readdir(dir, { withFileTypes: true })
    console.log(`[CommandsService] Reading ${scope} commands from ${dir}:`, entries.length, 'entries')

    for (const entry of entries) {
      // Only process .md files, skip hidden files
      if (!entry.isFile() || entry.name.startsWith('.') || !entry.name.endsWith('.md')) {
        continue
      }

      const commandPath = path.join(dir, entry.name)
      try {
        const content = await fs.readFile(commandPath, 'utf-8')
        const frontmatter = parseCommandFrontmatter(content)

        commands.push({
          id: entry.name.replace(/\.md$/, ''),
          name: frontmatter.name || entry.name.replace(/\.md$/, ''),
          description: frontmatter.description || '',
          scope,
          argumentHint: frontmatter.argumentHint,
          content
        })
        console.log(`[CommandsService] Loaded command:`, frontmatter.name || entry.name, `(${entry.name})`)
      } catch (err) {
        console.error(`[CommandsService] Error reading ${entry.name}:`, err)
      }
    }
  } catch (err) {
    console.log(`[CommandsService] Directory ${dir} does not exist or cannot be read`)
  }

  return commands
}

export class CommandsService {
  private projectCommandsDir: string | null = null

  /**
   * Set the project directory for loading project-level commands
   */
  setProjectDir(projectDir: string) {
    this.projectCommandsDir = path.join(projectDir, '.claude', 'commands')
    console.log('[CommandsService] Project commands dir set to:', this.projectCommandsDir)
  }

  /**
   * List all commands from project and user directories
   */
  async list(): Promise<CommandInfo[]> {
    console.log('[CommandsService] Listing commands...')
    console.log('[CommandsService] User commands dir:', USER_COMMANDS_DIR)
    console.log('[CommandsService] Project commands dir:', this.projectCommandsDir)
    const commands: CommandInfo[] = []

    // Load user commands
    const userCommands = await readCommandsFromDir(USER_COMMANDS_DIR, 'user')
    commands.push(...userCommands)

    // Load project commands (if project dir is set)
    if (this.projectCommandsDir) {
      const projectCommands = await readCommandsFromDir(this.projectCommandsDir, 'project')
      commands.push(...projectCommands)
    }

    // Sort: project commands first, then by name
    return commands.sort((a, b) => {
      if (a.scope !== b.scope) {
        return a.scope === 'project' ? -1 : 1
      }
      return a.name.localeCompare(b.name)
    })
  }

  /**
   * Get a specific command by ID
   */
  async get(id: string): Promise<CommandInfo | null> {
    const commands = await this.list()
    return commands.find(c => c.id === id) || null
  }
}

export const commandsService = new CommandsService()
