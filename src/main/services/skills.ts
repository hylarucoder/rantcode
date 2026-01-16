import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import * as os from 'node:os'
import type { SkillInfo, SkillFile } from '@shared/orpc/schemas'
import { parseFrontmatter } from './utils/frontmatter'

const SKILLS_DIR = path.join(os.homedir(), '.claude', 'skills')

interface SkillFrontmatter {
  name?: string
  description?: string
}

export class SkillsService {
  /**
   * Read a file from a skill directory
   */
  async readFile(skillId: string, filePath: string): Promise<string> {
    // 安全检查：防止路径遍历
    if (skillId.includes('..') || skillId.includes('/') || skillId.includes('\\')) {
      throw new Error('Invalid skill ID')
    }
    if (filePath.includes('..') || filePath.startsWith('/')) {
      throw new Error('Invalid file path')
    }

    const fullPath = path.join(SKILLS_DIR, skillId, filePath)

    // 确保路径在 skills 目录内
    if (!fullPath.startsWith(SKILLS_DIR)) {
      throw new Error('Invalid file path')
    }

    return fs.readFile(fullPath, 'utf-8')
  }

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

        const skillDir = path.join(SKILLS_DIR, entry.name)
        const skillPath = path.join(skillDir, 'SKILL.md')
        try {
          const content = await fs.readFile(skillPath, 'utf-8')
          const { data } = parseFrontmatter<SkillFrontmatter>(content)

          // 获取 skill 目录下的文件列表
          const files = await this.listFiles(skillDir)

          skills.push({
            id: entry.name,
            name: data?.name || entry.name,
            description: data?.description || '',
            content,
            files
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

  /**
   * List files in a skill directory (recursive)
   */
  private async listFiles(dir: string, relativePath = ''): Promise<SkillFile[]> {
    const files: SkillFile[] = []

    try {
      const entries = await fs.readdir(dir, { withFileTypes: true })

      for (const entry of entries) {
        // 跳过隐藏文件
        if (entry.name.startsWith('.')) continue

        const filePath = relativePath ? `${relativePath}/${entry.name}` : entry.name
        const fullPath = path.join(dir, entry.name)

        if (entry.isDirectory()) {
          // 递归读取子目录
          const children = await this.listFiles(fullPath, filePath)
          files.push({
            name: entry.name,
            path: filePath,
            isDir: true,
            children
          })
        } else {
          files.push({
            name: entry.name,
            path: filePath,
            isDir: false
          })
        }
      }
    } catch {
      // Ignore errors
    }

    // 排序：目录在前，然后按名称排序
    return files.sort((a, b) => {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1
      return a.name.localeCompare(b.name)
    })
  }
}

export const skillsService = new SkillsService()
