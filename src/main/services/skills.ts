import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import * as os from 'node:os'
import type { SkillInfo } from '@shared/orpc/schemas'

const SKILLS_DIR = path.join(os.homedir(), '.claude', 'skills')

/**
 * Parse frontmatter from SKILL.md content
 */
function parseFrontmatter(content: string): { name: string; description: string } {
  const frontmatterMatch = content.match(/^---\s*\n([\s\S]*?)\n---/)
  if (!frontmatterMatch) {
    return { name: '', description: '' }
  }

  const frontmatter = frontmatterMatch[1]
  const nameMatch = frontmatter.match(/^name:\s*(.+)$/m)
  const descMatch = frontmatter.match(/^description:\s*(.+)$/m)

  return {
    name: nameMatch?.[1]?.trim() ?? '',
    description: descMatch?.[1]?.trim() ?? ''
  }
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
          const { name, description } = parseFrontmatter(content)

          skills.push({
            id: entry.name,
            name: name || entry.name,
            description: description || '',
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
