import * as yaml from 'js-yaml'

/**
 * Parse YAML frontmatter from markdown content
 * @returns Object containing parsed data and body content (without frontmatter)
 */
export function parseFrontmatter<T = Record<string, unknown>>(
  content: string
): { data: T | null; body: string } {
  const frontmatterMatch = content.match(/^---\s*\n([\s\S]*?)\n---/)
  if (!frontmatterMatch) {
    return { data: null, body: content }
  }

  try {
    const data = yaml.load(frontmatterMatch[1]) as T
    const body = content.replace(/^---\s*\n[\s\S]*?\n---\s*\n/, '')
    return { data, body }
  } catch {
    return { data: null, body: content }
  }
}

/**
 * Parse a value that may be a comma-separated string or array into a string array
 * Used for frontmatter fields like tools, skills, tags, etc.
 */
export function parseStringList(value: unknown): string[] | undefined {
  if (!value) return undefined
  if (Array.isArray(value)) return value.map(String)
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  }
  return undefined
}

/**
 * Extract a simple frontmatter field value
 * Useful for cases where full YAML parsing is not needed
 */
export function extractFrontmatterField(
  content: string,
  fieldName: string
): string | undefined {
  const frontmatterMatch = content.match(/^---\s*\n([\s\S]*?)\n---/)
  if (!frontmatterMatch) return undefined

  const regex = new RegExp(`^${fieldName}:\\s*(.+)$`, 'm')
  const match = frontmatterMatch[1].match(regex)
  return match?.[1]?.trim()
}
