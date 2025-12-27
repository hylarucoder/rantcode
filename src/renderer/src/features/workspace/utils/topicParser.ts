/**
 * 选题和缩略图的文件解析工具
 *
 * 用于解析和生成 MDX 格式的选题和缩略图文件。
 */

import type { Topic, Thumbnail } from '@/features/workspace/types'

/**
 * 解析选题 MDX 文件
 */
export function parseTopicMDX(id: string, content: string): Topic | null {
  try {
    const frontmatter = parseAdvancedFrontmatter(content)
    if (!frontmatter) {
      return null
    }

    return {
      id,
      title: frontmatter.title || 'Untitled',
      status: frontmatter.status || 'idea',
      description: frontmatter.description,
      sourceType: frontmatter.sourceType,
      sourceRef: frontmatter.sourceRef,
      confidence: frontmatter.confidence ? parseInt(frontmatter.confidence, 10) : undefined,
      competitorRefs: frontmatter.competitorRefs,
      projectId: frontmatter.projectId,
      thumbnailIds: frontmatter.thumbnailIds,
      tags: frontmatter.tags,
      createdAt: frontmatter.createdAt || new Date().toISOString(),
      updatedAt: frontmatter.updatedAt || new Date().toISOString()
    }
  } catch (error) {
    console.error('Failed to parse topic MDX:', error)
    return null
  }
}

/**
 * 生成选题 MDX 文件内容
 */
export function generateTopicMDX(topic: Partial<Topic> & { title: string }): string {
  const now = new Date().toISOString()

  const frontmatter: Record<string, string> = {
    title: topic.title,
    status: topic.status || 'idea',
    createdAt: topic.createdAt || now,
    updatedAt: now
  }

  if (topic.description) {
    frontmatter.description = topic.description
  }
  if (topic.sourceType) {
    frontmatter.sourceType = topic.sourceType
  }
  if (topic.sourceRef) {
    frontmatter.sourceRef = topic.sourceRef
  }
  if (topic.confidence !== undefined) {
    frontmatter.confidence = String(topic.confidence)
  }
  if (topic.projectId) {
    frontmatter.projectId = topic.projectId
  }
  if (topic.tags && topic.tags.length > 0) {
    frontmatter.tags = JSON.stringify(topic.tags)
  }

  const frontmatterYAML = Object.entries(frontmatter)
    .map(([key, value]) => {
      // 处理数组和特殊字符
      if (key === 'tags' && value.startsWith('[')) {
        return `${key}: ${value}`
      }
      return `${key}: ${value}`
    })
    .join('\n')

  return `---\n${frontmatterYAML}\n---\n\n# ${topic.title}\n\n`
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

    return {
      id,
      title: frontmatter.title,
      status: frontmatter.status || 'draft',
      imagePath: frontmatter.imagePath || '',
      width: frontmatter.width ? parseInt(frontmatter.width, 10) : undefined,
      height: frontmatter.height ? parseInt(frontmatter.height, 10) : undefined,
      topicId: frontmatter.topicId || '',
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
export function generateThumbnailMDX(thumbnail: Partial<Thumbnail> & { imagePath: string; topicId: string }): string {
  const now = new Date().toISOString()

  const frontmatter: Record<string, string> = {
    imagePath: thumbnail.imagePath,
    topicId: thumbnail.topicId,
    status: thumbnail.status || 'draft',
    createdAt: thumbnail.createdAt || now,
    updatedAt: now
  }

  if (thumbnail.title) {
    frontmatter.title = thumbnail.title
  }
  if (thumbnail.width) {
    frontmatter.width = String(thumbnail.width)
  }
  if (thumbnail.height) {
    frontmatter.height = String(thumbnail.height)
  }

  const frontmatterYAML = Object.entries(frontmatter)
    .map(([key, value]) => `${key}: ${value}`)
    .join('\n')

  return `---\n${frontmatterYAML}\n---\n\n# ${thumbnail.title || 'Thumbnail'}\n\n`
}

/**
 * 高级 frontmatter 解析器，支持数组和嵌套对象
 */
function parseAdvancedFrontmatter(content: string): Record<string, any> | null {
  const match = content.match(/^---\s*\n([\s\S]*?)\n---/)
  if (!match) return null

  const result: Record<string, any> = {}
  const lines = match[1].split('\n')

  for (const line of lines) {
    const colonIndex = line.indexOf(':')
    if (colonIndex <= 0) continue

    const key = line.slice(0, colonIndex).trim()
    let value = line.slice(colonIndex + 1).trim()

    // 处理带引号的字符串
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      result[key] = value.slice(1, -1)
      continue
    }

    // 处理数组
    if (value.startsWith('[') && value.endsWith(']')) {
      try {
        result[key] = JSON.parse(value)
        continue
      } catch {
        // 如果解析失败，按简单数组处理
        const items = value.slice(1, -1).split(',').map((item) => item.trim().replace(/^['"]|['"]$/g, ''))
        result[key] = items
        continue
      }
    }

    // 处理数字
    if (/^\d+$/.test(value)) {
      result[key] = parseInt(value, 10)
      continue
    }

    // 处理布尔值
    if (value === 'true') {
      result[key] = true
      continue
    }
    if (value === 'false') {
      result[key] = false
      continue
    }

    // 默认作为字符串
    result[key] = value
  }

  return result
}
