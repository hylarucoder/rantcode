/**
 * 选题和缩略图的文件解析工具
 *
 * 用于解析和生成 MDX 格式的选题和缩略图文件。
 */

import type { Thumbnail, Topic, TopicSource, TopicStatus } from '@/features/workspace/types'

/**
 * Topic frontmatter 类型定义
 */
interface TopicFrontmatter {
  title?: string
  status?: string
  description?: string
  sourceType?: string
  sourceRef?: string
  confidence?: number | string
  competitorRefs?: string[]
  vaultId?: string
  thumbnailIds?: string[]
  tags?: string[]
  createdAt?: string
  updatedAt?: string
  [key: string]: unknown
}

/**
 * 解析选题 MDX 文件
 */
export function parseTopicMDX(id: string, content: string): Topic | null {
  try {
    console.log('[parseTopicMDX] Parsing:', id)
    console.log('[parseTopicMDX] Raw content:', content)

    const frontmatter = parseAdvancedFrontmatter(content)
    if (!frontmatter) {
      console.warn('[parseTopicMDX] No frontmatter found in:', id)
      return null
    }

    console.log('[parseTopicMDX] Frontmatter parsed:', frontmatter)

    const topic: Topic = {
      id,
      title: frontmatter.title || 'Untitled',
      status: (frontmatter.status || 'idea') as TopicStatus,
      description: frontmatter.description,
      sourceType: frontmatter.sourceType as TopicSource | undefined,
      sourceRef: frontmatter.sourceRef,
      confidence: frontmatter.confidence ? parseInt(String(frontmatter.confidence), 10) : undefined,
      competitorRefs: frontmatter.competitorRefs,
      vaultId: frontmatter.vaultId,
      thumbnailIds: frontmatter.thumbnailIds,
      tags: frontmatter.tags,
      createdAt: frontmatter.createdAt || new Date().toISOString(),
      updatedAt: frontmatter.updatedAt || new Date().toISOString()
    }

    console.log('[parseTopicMDX] Topic parsed:', topic)

    return topic
  } catch (error) {
    console.error('[parseTopicMDX] Failed to parse topic MDX:', error)
    return null
  }
}

/**
 * 生成选题 MDX 文件内容
 */
export function generateTopicMDX(topic: Partial<Topic> & { title: string }): string {
  const now = new Date().toISOString()

  const lines: string[] = []

  // title 和 status 是必需的
  lines.push(`title: "${escapeYamlString(topic.title)}"`)
  lines.push(`status: ${topic.status || 'idea'}`)

  // 可选字段
  if (topic.description) {
    lines.push(`description: "${escapeYamlString(topic.description)}"`)
  }
  if (topic.sourceType) {
    lines.push(`sourceType: ${topic.sourceType}`)
  }
  if (topic.sourceRef) {
    lines.push(`sourceRef: "${escapeYamlString(topic.sourceRef)}"`)
  }
  if (topic.confidence !== undefined) {
    lines.push(`confidence: ${topic.confidence}`)
  }
  if (topic.vaultId) {
    lines.push(`vaultId: "${escapeYamlString(topic.vaultId)}"`)
  }
  if (topic.tags && topic.tags.length > 0) {
    const tagsJson = JSON.stringify(topic.tags)
    lines.push(`tags: ${tagsJson}`)
  }

  lines.push(`createdAt: ${topic.createdAt || now}`)
  lines.push(`updatedAt: ${now}`)

  return `---\n${lines.join('\n')}\n---\n\n# ${topic.title}\n\n`
}

/**
 * 转义 YAML 字符串中的特殊字符
 */
function escapeYamlString(str: string): string {
  return str
    .replace(/\\/g, '\\\\') // 反斜杠
    .replace(/"/g, '\\"') // 双引号
    .replace(/\n/g, '\\n') // 换行
    .replace(/\r/g, '\\r') // 回车
    .replace(/\t/g, '\\t') // 制表符
}

/**
 * 解析缩略图 MDX 文件
 */
export function parseThumbnailMDX(id: string, content: string): Thumbnail | null {
  try {
    const frontmatter = parseAdvancedFrontmatter(content)
    if (!frontmatter) {
      return null
    }

    const readString = (value: unknown): string => (typeof value === 'string' ? value : '')
    const readNumber = (value: unknown): number | undefined => {
      if (typeof value === 'number' && Number.isFinite(value)) return value
      if (typeof value === 'string' && value.trim()) {
        const parsed = Number(value)
        return Number.isFinite(parsed) ? parsed : undefined
      }
      return undefined
    }

    return {
      id,
      title: frontmatter.title,
      status: (frontmatter.status || 'draft') as Thumbnail['status'],
      imagePath: readString(frontmatter.imagePath),
      width: readNumber(frontmatter.width),
      height: readNumber(frontmatter.height),
      topicId: readString(frontmatter.topicId),
      createdAt: frontmatter.createdAt || new Date().toISOString(),
      updatedAt: frontmatter.updatedAt || new Date().toISOString()
    }
  } catch (error) {
    console.error('Failed to parse thumbnail MDX:', error)
    return null
  }
}

/**
 * 生成缩略图 MDX 文件内容
 */
export function generateThumbnailMDX(
  thumbnail: Partial<Thumbnail> & { imagePath: string; topicId: string }
): string {
  const now = new Date().toISOString()

  const lines: string[] = []

  // 必需字段
  lines.push(`imagePath: "${escapeYamlString(thumbnail.imagePath)}"`)
  lines.push(`topicId: "${escapeYamlString(thumbnail.topicId)}"`)
  lines.push(`status: ${thumbnail.status || 'draft'}`)

  // 可选字段
  if (thumbnail.title) {
    lines.push(`title: "${escapeYamlString(thumbnail.title)}"`)
  }
  if (thumbnail.width) {
    lines.push(`width: ${thumbnail.width}`)
  }
  if (thumbnail.height) {
    lines.push(`height: ${thumbnail.height}`)
  }

  lines.push(`createdAt: ${thumbnail.createdAt || now}`)
  lines.push(`updatedAt: ${now}`)

  return `---\n${lines.join('\n')}\n---\n\n# ${thumbnail.title || 'Thumbnail'}\n\n`
}

/**
 * 高级 frontmatter 解析器，支持数组和嵌套对象
 */
function parseAdvancedFrontmatter(content: string): TopicFrontmatter | null {
  const match = content.match(/^---\s*\n([\s\S]*?)\n---/)
  if (!match) return null

  const result: TopicFrontmatter = {}
  const lines = match[1].split('\n')

  for (const line of lines) {
    const colonIndex = line.indexOf(':')
    if (colonIndex <= 0) continue

    const key = line.slice(0, colonIndex).trim()
    let value = line.slice(colonIndex + 1).trim()

    // 空值处理
    if (!value) {
      ;(result as Record<string, unknown>)[key] = ''
      continue
    }

    // 处理带引号的字符串（包括转义字符）
    if (value.startsWith('"') && value.endsWith('"')) {
      ;(result as Record<string, unknown>)[key] = parseQuotedString(value.slice(1, -1))
      continue
    }
    if (value.startsWith("'") && value.endsWith("'")) {
      ;(result as Record<string, unknown>)[key] = value.slice(1, -1)
      continue
    }

    // 处理数组
    if (value.startsWith('[') && value.endsWith(']')) {
      try {
        ;(result as Record<string, unknown>)[key] = JSON.parse(value)
        continue
      } catch {
        // 如果解析失败，按简单数组处理
        const items = value
          .slice(1, -1)
          .split(',')
          .map((item) => item.trim().replace(/^['"]|['"]$/g, ''))
        ;(result as Record<string, unknown>)[key] = items
        continue
      }
    }

    // 处理数字
    if (/^\d+$/.test(value)) {
      ;(result as Record<string, unknown>)[key] = parseInt(value, 10)
      continue
    }

    // 处理布尔值
    if (value === 'true') {
      ;(result as Record<string, unknown>)[key] = true
      continue
    }
    if (value === 'false') {
      ;(result as Record<string, unknown>)[key] = false
      continue
    }

    // 默认作为字符串
    ;(result as Record<string, unknown>)[key] = value
  }

  return result
}

/**
 * 解析带转义字符的字符串
 */
function parseQuotedString(str: string): string {
  return str
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, '\\')
}
