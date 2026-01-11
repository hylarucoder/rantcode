import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import * as os from 'node:os'
import type { SkillInfo } from '@shared/orpc/schemas'
import { parseFrontmatter } from './utils/frontmatter'

const SKILLS_DIR = path.join(os.homedir(), '.claude', 'skills')

interface SkillFrontmatter {
  name?: string
  description?: string
}

export class SkillsService {
  /**
   * List all Claude Code skills from ~/.claude/skills/
   */
  async list(): Promise<SkillInfo[]> {
    const skills: SkillInfo[] = []

    try {
      const entries = await fs.readdir(SKILLS_DIR, { withFileTypes: true })

      for (const entry of entries) {
        if (!entry.isDirectory() || entry.name.startsWith('.')) {
          continue
        }

        const skillPath = path.join(SKILLS_DIR, entry.name, 'SKILL.md')
        try {
          const content = await fs.readFile(skillPath, 'utf-8')
          const { data } = parseFrontmatter<SkillFrontmatter>(content)

          skills.push({
            id: entry.name,
            name: data?.name || entry.name,
            description: data?.description || '',
            content
          })
        } catch {
          // Skip if SKILL.md doesn't exist or can't be read
        }
      }
    } catch {
      // Skills directory doesn't exist
    }

    return skills.sort((a, b) => a.name.localeCompare(b.name))
  }
}

export const skillsService = new SkillsService()
