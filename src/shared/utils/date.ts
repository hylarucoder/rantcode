/**
 * 日期时间工具函数
 *
 * 统一项目中的日期时间处理，避免重复代码
 */

/**
 * 获取当前时间的 ISO 字符串
 *
 * @example
 * nowISO() // "2024-01-15T10:30:00.000Z"
 */
export function nowISO(): string {
  return new Date().toISOString()
}

/**
 * 格式化日期为 YYYYMMDD 格式
 *
 * @example
 * formatDateCompact() // "20240115"
 * formatDateCompact(new Date('2024-03-20')) // "20240320"
 */
export function formatDateCompact(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10).replace(/-/g, '')
}

/**
 * 将 YYYYMMDD 格式转换为 YYYY-MM-DD
 *
 * @example
 * formatDateFromCompact("20240115") // "2024-01-15"
 */
export function formatDateFromCompact(yyyymmdd: string): string {
  if (yyyymmdd.length !== 8) return yyyymmdd
  return `${yyyymmdd.slice(0, 4)}-${yyyymmdd.slice(4, 6)}-${yyyymmdd.slice(6, 8)}`
}

/**
 * 获取本地时间字符串 (HH:MM:SS)
 *
 * @example
 * getLocalTimeString() // "10:30:45"
 */
export function getLocalTimeString(date: Date = new Date()): string {
  return date.toLocaleTimeString()
}
