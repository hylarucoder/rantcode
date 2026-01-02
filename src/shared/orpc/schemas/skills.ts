import { z } from 'zod'

/** Skill 信息 */
export const skillInfoSchema = z.object({
  /** Skill 目录名 */
  id: z.string(),
  /** Skill 名称 (from frontmatter) */
  name: z.string(),
  /** Skill 描述 (from frontmatter) */
  description: z.string(),
  /** SKILL.md 完整内容 */
  content: z.string()
})

export type SkillInfo = z.infer<typeof skillInfoSchema>

/** Skills 列表响应 */
export const skillsListSchema = z.array(skillInfoSchema)

export type SkillsList = z.infer<typeof skillsListSchema>
