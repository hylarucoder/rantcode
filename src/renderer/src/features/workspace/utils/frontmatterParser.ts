/**
 * Frontmatter 解析与更新工具
 *
 * 统一的 YAML frontmatter 解析器，支持：
 * - 字符串（带引号和不带引号）
 * - 数字
 * - 布尔值
 * - 数组（JSON 格式）
 */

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

/**
 * 解析 frontmatter 为键值对
 * 支持字符串、数字、布尔值、数组
 */
export function parseFrontmatter(content: string): Record<string, unknown> {
  const match = content.match(/^---\s*\n([\s\S]*?)\n---/)
  if (!match) return {}

  const result: Record<string, unknown> = {}
  const lines = match[1].split('\n')

  for (const line of lines) {
    const colonIndex = line.indexOf(':')
    if (colonIndex <= 0) continue

    const key = line.slice(0, colonIndex).trim()
    let value = line.slice(colonIndex + 1).trim()

    // 空值处理
    if (!value) {
      result[key] = ''
      continue
    }

    // 处理双引号字符串（包括转义字符）
    if (value.startsWith('"') && value.endsWith('"')) {
      result[key] = parseQuotedString(value.slice(1, -1))
      continue
    }

    // 处理单引号字符串
    if (value.startsWith("'") && value.endsWith("'")) {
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
        const items = value
          .slice(1, -1)
          .split(',')
          .map((item) => item.trim().replace(/^['"]|['"]$/g, ''))
        result[key] = items
        continue
      }
    }

    // 处理数字
    if (/^-?\d+(\.\d+)?$/.test(value)) {
      result[key] = Number(value)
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

/**
 * 获取 frontmatter 字段的字符串值
 * 便捷函数，用于需要字符串的场景
 */
export function getFrontmatterString(fm: Record<string, unknown>, key: string): string {
  const value = fm[key]
  if (value === undefined || value === null) return ''
  return String(value)
}

/**
 * 转义 YAML 字符串中的特殊字符
 */
export function escapeYamlString(str: string): string {
  return str
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t')
}

/**
 * 将值格式化为 YAML 格式
 */
function formatYamlValue(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') {
    // 如果包含特殊字符，使用引号
    if (/[:\n\r\t"'#]/.test(value) || value.includes('\\')) {
      return `"${escapeYamlString(value)}"`
    }
    return value
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  if (Array.isArray(value)) {
    return JSON.stringify(value)
  }
  return String(value)
}

/**
 * 更新 frontmatter 中的单个字段
 */
export function updateFrontmatter(content: string, key: string, value: unknown): string {
  const formattedValue = formatYamlValue(value)
  const match = content.match(/^(---\s*\n)([\s\S]*?)(\n---)/)

  if (!match) {
    // 没有 frontmatter，创建一个
    return `---\n${key}: ${formattedValue}\n---\n\n${content}`
  }

  const [, start, fmContent, end] = match
  const lines = fmContent.split('\n')
  let found = false

  const newLines = lines.map((line) => {
    const colonIndex = line.indexOf(':')
    if (colonIndex > 0) {
      const lineKey = line.slice(0, colonIndex).trim()
      if (lineKey === key) {
        found = true
        return `${key}: ${formattedValue}`
      }
    }
    return line
  })

  if (!found) {
    newLines.push(`${key}: ${formattedValue}`)
  }

  const restContent = content.slice(match[0].length)
  return `${start}${newLines.join('\n')}${end}${restContent}`
}

/**
 * 更新 frontmatter 中的多个字段
 */
export function updateFrontmatterFields(content: string, updates: Record<string, unknown>): string {
  let result = content
  for (const [key, value] of Object.entries(updates)) {
    result = updateFrontmatter(result, key, value)
  }
  return result
}

/**
 * 从文件名生成标题
 */
export function titleFromFilename(filename: string): string {
  return filename
    .replace(/\.mdx?$/, '')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

/**
 * 检查内容是否有 frontmatter
 */
export function hasFrontmatter(content: string): boolean {
  return /^---\s*\n[\s\S]*?\n---/.test(content)
}

/**
 * 获取 frontmatter 的原始文本
 */
export function getFrontmatterRaw(content: string): string | null {
  const match = content.match(/^---\s*\n([\s\S]*?)\n---/)
  return match ? match[1] : null
}
