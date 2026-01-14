/**
 * 选题和缩略图的文件解析工具
 *
 * 用于解析和生成 MDX 格式的选题和缩略图文件。
 */

import type { Thumbnail, Topic, TopicSource, TopicStatus } from '@/features/workspace/types'
import { parseFrontmatter } from '@/features/workspace/utils/frontmatterParser'

/**
 * 解析选题 MDX 文件
 */
export function parseTopicMDX(id: string, content: string): Topic | null {
  try {
    const fm = parseFrontmatter(content)
    if (Object.keys(fm).length === 0) {
      return null
    }

    return {
      id,
      title: String(fm.title || 'Untitled'),
      status: (fm.status || 'idea') as TopicStatus,
      description: fm.description ? String(fm.description) : undefined,
      sourceType: fm.sourceType as TopicSource | undefined,
      sourceRef: fm.sourceRef ? String(fm.sourceRef) : undefined,
      confidence: typeof fm.confidence === 'number' ? fm.confidence : undefined,
      competitorRefs: Array.isArray(fm.competitorRefs) ? fm.competitorRefs : undefined,
      vaultId: fm.vaultId ? String(fm.vaultId) : undefined,
      thumbnailIds: Array.isArray(fm.thumbnailIds) ? fm.thumbnailIds : undefined,
      tags: Array.isArray(fm.tags) ? fm.tags : undefined,
      createdAt: String(fm.createdAt || new Date().toISOString()),
      updatedAt: String(fm.updatedAt || new Date().toISOString())
    }
  } catch (error) {
    console.error('[parseTopicMDX] Failed to parse:', error)
    return null
  }
}

/**
 * 转义 YAML 字符串中的特殊字符
 */
function escapeYamlString(str: string): string {
  return str
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t')
}

/**
 * 生成选题 MDX 文件内容
 */
export function generateTopicMDX(topic: Partial<Topic> & { title: string }): string {
  const now = new Date().toISOString()
  const lines: string[] = []

  lines.push(`title: "${escapeYamlString(topic.title)}"`)
  lines.push(`status: ${topic.status || 'idea'}`)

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
    lines.push(`tags: ${JSON.stringify(topic.tags)}`)
  }

  lines.push(`createdAt: ${topic.createdAt || now}`)
  lines.push(`updatedAt: ${now}`)

  return `---\n${lines.join('\n')}\n---\n\n# ${topic.title}\n\n`
}

/**
 * 解析缩略图 MDX 文件
 */
export function parseThumbnailMDX(id: string, content: string): Thumbnail | null {
  try {
    const fm = parseFrontmatter(content)
    if (Object.keys(fm).length === 0) {
      return null
    }

    return {
      id,
      title: fm.title ? String(fm.title) : undefined,
      status: (fm.status || 'draft') as Thumbnail['status'],
      imagePath: String(fm.imagePath || ''),
      width: typeof fm.width === 'number' ? fm.width : undefined,
      height: typeof fm.height === 'number' ? fm.height : undefined,
      topicId: String(fm.topicId || ''),
      createdAt: String(fm.createdAt || new Date().toISOString()),
      updatedAt: String(fm.updatedAt || new Date().toISOString())
    }
  } catch (error) {
    console.error('[parseThumbnailMDX] Failed to parse:', error)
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

  lines.push(`imagePath: "${escapeYamlString(thumbnail.imagePath)}"`)
  lines.push(`topicId: "${escapeYamlString(thumbnail.topicId)}"`)
  lines.push(`status: ${thumbnail.status || 'draft'}`)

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
