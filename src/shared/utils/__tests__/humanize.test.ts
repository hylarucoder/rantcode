import { describe, expect, it } from 'vitest'
import { humanizeDuration, humanizeRelativeTime, formatAbsoluteTime } from '../humanize'

describe('humanizeDuration', () => {
  it('returns milliseconds for values under 1 second', () => {
    expect(humanizeDuration(0)).toBe('0ms')
    expect(humanizeDuration(500)).toBe('500ms')
    expect(humanizeDuration(999)).toBe('999ms')
  })

  it('returns seconds for values under 1 minute', () => {
    expect(humanizeDuration(1000)).toBe('1.0s')
    expect(humanizeDuration(1500)).toBe('1.5s')
    expect(humanizeDuration(59999)).toBe('60.0s')
  })

  it('returns minutes and seconds for values under 1 hour', () => {
    expect(humanizeDuration(60000)).toBe('1m')
    expect(humanizeDuration(65000)).toBe('1m 5s')
    expect(humanizeDuration(90000)).toBe('1m 30s')
    expect(humanizeDuration(3599000)).toBe('59m 59s')
  })

  it('returns hours and minutes for values over 1 hour', () => {
    expect(humanizeDuration(3600000)).toBe('1h')
    expect(humanizeDuration(3660000)).toBe('1h 1m')
    expect(humanizeDuration(7200000)).toBe('2h')
    expect(humanizeDuration(7320000)).toBe('2h 2m')
  })
})

describe('humanizeRelativeTime', () => {
  const NOW = 1704067200000 // 2024-01-01 00:00:00 UTC

  it('returns "刚刚" for recent timestamps', () => {
    expect(humanizeRelativeTime(NOW, NOW)).toBe('刚刚')
    expect(humanizeRelativeTime(NOW - 30_000, NOW)).toBe('刚刚')
    expect(humanizeRelativeTime(NOW - 59_999, NOW)).toBe('刚刚')
  })

  it('returns "刚刚" for future timestamps', () => {
    expect(humanizeRelativeTime(NOW + 1000, NOW)).toBe('刚刚')
  })

  it('returns minutes for values under 1 hour', () => {
    expect(humanizeRelativeTime(NOW - 60_000, NOW)).toBe('1 分钟前')
    expect(humanizeRelativeTime(NOW - 120_000, NOW)).toBe('2 分钟前')
    expect(humanizeRelativeTime(NOW - 3599_000, NOW)).toBe('59 分钟前')
  })

  it('returns hours for values under 1 day', () => {
    expect(humanizeRelativeTime(NOW - 3600_000, NOW)).toBe('1 小时前')
    expect(humanizeRelativeTime(NOW - 7200_000, NOW)).toBe('2 小时前')
    expect(humanizeRelativeTime(NOW - 86399_000, NOW)).toBe('23 小时前')
  })

  it('returns days for values under 1 week', () => {
    expect(humanizeRelativeTime(NOW - 86400_000, NOW)).toBe('1 天前')
    expect(humanizeRelativeTime(NOW - 172800_000, NOW)).toBe('2 天前')
    expect(humanizeRelativeTime(NOW - 604799_000, NOW)).toBe('6 天前')
  })

  it('returns absolute date for values over 1 week', () => {
    // 7 days ago from 2024-01-01 = 2023-12-25
    expect(humanizeRelativeTime(NOW - 604800_000, NOW)).toBe('12月25日')
  })
})

describe('formatAbsoluteTime', () => {
  it('returns time in HH:mm format', () => {
    // 2024-01-01 14:20:30 UTC
    const timestamp = 1704119430000
    expect(formatAbsoluteTime(timestamp)).toMatch(/^\d{2}:\d{2}$/)
  })

  it('returns date and time when showDate is true', () => {
    // 2024-11-29 14:20:00 UTC
    const timestamp = 1732890000000
    const result = formatAbsoluteTime(timestamp, true)
    expect(result).toMatch(/^\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}$/)
  })

  it('pads single digit hours and minutes with zeros', () => {
    // 2024-01-01 05:03:00 UTC
    const timestamp = new Date('2024-01-01T05:03:00Z').getTime()
    const result = formatAbsoluteTime(timestamp)
    expect(result).toMatch(/:\d{2}$/)
  })
})
