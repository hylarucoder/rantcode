import { z } from 'zod'

/** Skill 文件信息 (递归结构支持目录展开) */
export const skillFileSchema: z.ZodType<SkillFile> = z.lazy(() =>
  z.object({
    /** 文件名 */
    name: z.string(),
    /** 相对于 skill 目录的路径 */
    path: z.string(),
    /** 是否是目录 */
    isDir: z.boolean(),
    /** 子文件/目录 (仅目录有) */
    children: z.array(skillFileSchema).optional()
  })
)

export interface SkillFile {
  name: string
  path: string
  isDir: boolean
  children?: SkillFile[]
}

/** Skill 信息 */
export const skillInfoSchema = z.object({
  /** Skill 目录名 */
  id: z.string(),
  /** Skill 名称 (from frontmatter) */
  name: z.string(),
  /** Skill 描述 (from frontmatter) */
  description: z.string(),
  /** SKILL.md 完整内容 */
  content: z.string(),
  /** Skill 目录下的文件列表 */
  files: z.array(skillFileSchema)
})

export type SkillInfo = z.infer<typeof skillInfoSchema>

/** Skills 列表响应 */
export const skillsListSchema = z.array(skillInfoSchema)

export type SkillsList = z.infer<typeof skillsListSchema>

/** 读取 Skill 文件请求 */
export const skillReadFileInputSchema = z.object({
  /** Skill ID (目录名) */
  skillId: z.string(),
  /** 相对于 skill 目录的文件路径 */
  filePath: z.string()
})

export type SkillReadFileInput = z.infer<typeof skillReadFileInputSchema>

/** 读取 Skill 文件响应 */
export const skillReadFileOutputSchema = z.string()

export type SkillReadFileOutput = z.infer<typeof skillReadFileOutputSchema>
