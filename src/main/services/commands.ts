import * as fs from 'node:fs/promises'
import * as os from 'node:os'
import * as path from 'node:path'

import type { CommandInfo } from '@shared/orpc/schemas'

import { loggerService } from './logger'
import { parseFrontmatter } from './utils/frontmatter'

const USER_COMMANDS_DIR = path.join(os.homedir(), '.claude', 'commands')
const log = loggerService.child('commands')

interface CommandFrontmatter {
  name?: string
  description?: string
  'argument-hint'?: string
}

/**
 * Read commands from a directory
 */
async function readCommandsFromDir(dir: string, scope: 'project' | 'user'): Promise<CommandInfo[]> {
  const commands: CommandInfo[] = []

  try {
    const entries = await fs.readdir(dir, { withFileTypes: true })
    log.debug('reading commands', { scope, dir, count: entries.length })

    for (const entry of entries) {
      // Only process .md files, skip hidden files
      if (!entry.isFile() || entry.name.startsWith('.') || !entry.name.endsWith('.md')) {
        continue
      }

      const commandPath = path.join(dir, entry.name)
      try {
        const content = await fs.readFile(commandPath, 'utf-8')
        const { data } = parseFrontmatter<CommandFrontmatter>(content)

        commands.push({
          id: entry.name.replace(/\.md$/, ''),
          name: data?.name || entry.name.replace(/\.md$/, ''),
          description: data?.description || '',
          scope,
          argumentHint: data?.['argument-hint'],
          content
        })
        log.debug('loaded command', { name: data?.name || entry.name, file: entry.name })
      } catch (err) {
        log.error('error reading command', { file: entry.name, error: (err as Error).message })
      }
    }
  } catch {
    log.debug('directory not readable', { dir })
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
    log.debug('project commands dir set', { dir: this.projectCommandsDir })
  }

  /**
   * List all commands from project and user directories
   */
  async list(): Promise<CommandInfo[]> {
    log.debug('listing commands', {
      userDir: USER_COMMANDS_DIR,
      projectDir: this.projectCommandsDir
    })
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
    return commands.sort(function (a, b) {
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
    return (
      commands.find(function (c) {
        return c.id === id
      }) ?? null
    )
  }
}

export const commandsService = new CommandsService()
