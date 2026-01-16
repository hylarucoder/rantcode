/**
 * 字符串处理工具函数
 *
 * 统一项目中的字符串处理，避免重复代码
 */

/**
 * 转义 YAML 字符串中的特殊字符
 *
 * @example
 * escapeYamlString('Hello "World"') // 'Hello \\"World\\"'
 * escapeYamlString('Line1\nLine2')  // 'Line1\\nLine2'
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
 * 生成 URL 友好的 slug
 * 支持中文字符
 *
 * @example
 * slugify('Hello World!')        // "hello-world"
 * slugify('中文标题 Test')        // "中文标题-test"
 */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-|-$/g, '')
}

/**
 * 清理文件名，移除非法字符
 *
 * @example
 * sanitizeFileName('file:name?.txt') // "file-name-.txt"
 */
export function sanitizeFileName(name: string, maxLength = 200): string {
  return name
    .replace(/[<>:"/\\|?*]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength)
}
