/**
 * 路径处理工具函数
 *
 * 统一项目中的路径处理，避免重复代码
 */

/**
 * 从路径中提取文件名
 *
 * @example
 * getFileName('/path/to/file.txt') // "file.txt"
 * getFileName('file.txt')          // "file.txt"
 */
export function getFileName(path: string): string {
  return path.split('/').pop() || path
}

/**
 * 从路径中提取不带扩展名的文件名
 *
 * @example
 * getFileBaseName('/path/to/file.txt') // "file"
 * getFileBaseName('file.md')           // "file"
 */
export function getFileBaseName(path: string): string {
  const name = getFileName(path)
  const dotIndex = name.lastIndexOf('.')
  return dotIndex > 0 ? name.slice(0, dotIndex) : name
}

/**
 * 获取文件扩展名（包含点号）
 *
 * @example
 * getFileExtension('/path/to/file.txt') // ".txt"
 * getFileExtension('file')              // ""
 */
export function getFileExtension(path: string): string {
  const name = getFileName(path)
  const dotIndex = name.lastIndexOf('.')
  return dotIndex > 0 ? name.slice(dotIndex) : ''
}

/**
 * 获取父目录路径
 *
 * @example
 * getParentPath('/path/to/file.txt') // "/path/to"
 * getParentPath('file.txt')          // ""
 */
export function getParentPath(path: string): string {
  const parts = path.split('/')
  parts.pop()
  return parts.join('/')
}

/**
 * 解析相对路径
 *
 * @example
 * resolveRelativePath('/docs/intro.md', '../guide/start.md') // "/guide/start.md"
 * resolveRelativePath('/docs/intro.md', './other.md')        // "/docs/other.md"
 */
export function resolveRelativePath(basePath: string, relativePath: string): string {
  const baseDir = getParentPath(basePath)
  const parts = relativePath.split('/')
  const resolvedParts = baseDir ? baseDir.split('/') : []

  for (const part of parts) {
    if (part === '..') {
      resolvedParts.pop()
    } else if (part !== '.') {
      resolvedParts.push(part)
    }
  }

  return resolvedParts.join('/')
}
