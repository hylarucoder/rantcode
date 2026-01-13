/**
 * Custom Test Assertions
 *
 * 项目特定的断言辅助函数
 */

import { expect } from 'vitest'

/**
 * 断言对象包含指定的部分属性
 */
export function expectToContainProperties<T extends object>(actual: T, expected: Partial<T>): void {
  for (const [key, value] of Object.entries(expected)) {
    expect(actual).toHaveProperty(key, value)
  }
}

/**
 * 断言数组包含具有特定属性的对象
 */
export function expectArrayToContainObjectWith<T extends object>(
  array: T[],
  properties: Partial<T>
): void {
  const found = array.some((item) =>
    Object.entries(properties).every(
      ([key, value]) => (item as Record<string, unknown>)[key] === value
    )
  )
  expect(found).toBe(true)
}

/**
 * 断言函数在指定时间内完成
 */
export async function expectToCompleteWithin<T>(
  fn: () => Promise<T>,
  timeoutMs: number
): Promise<T> {
  const startTime = Date.now()
  const result = await fn()
  const duration = Date.now() - startTime
  expect(duration).toBeLessThan(timeoutMs)
  return result
}

/**
 * 断言 Trace Session 结构正确
 */
export function expectValidTraceSession(session: { meta: unknown; events: unknown[] }): void {
  expect(session).toHaveProperty('meta')
  expect(session).toHaveProperty('events')
  expect(Array.isArray(session.events)).toBe(true)
}

/**
 * 断言错误消息匹配
 */
export function expectErrorMessage(error: unknown, message: string | RegExp): void {
  expect(error).toBeInstanceOf(Error)
  if (typeof message === 'string') {
    expect((error as Error).message).toContain(message)
  } else {
    expect((error as Error).message).toMatch(message)
  }
}
