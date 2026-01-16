import { describe, expect, it, afterEach } from 'vitest'
import {
  getPlatform,
  isMacOS,
  isWindows,
  isLinux,
  getPathSeparator,
  getWindowConfig,
  getVibrancyConfig
} from '../platform'

describe('getPlatform', () => {
  const originalPlatform = process.platform

  afterEach(() => {
    Object.defineProperty(process, 'platform', { value: originalPlatform })
  })

  it('returns darwin for macOS', () => {
    Object.defineProperty(process, 'platform', { value: 'darwin' })
    expect(getPlatform()).toBe('darwin')
  })

  it('returns win32 for Windows', () => {
    Object.defineProperty(process, 'platform', { value: 'win32' })
    expect(getPlatform()).toBe('win32')
  })

  it('returns linux for Linux', () => {
    Object.defineProperty(process, 'platform', { value: 'linux' })
    expect(getPlatform()).toBe('linux')
  })

  it('returns unknown for unsupported platforms', () => {
    Object.defineProperty(process, 'platform', { value: 'freebsd' })
    expect(getPlatform()).toBe('unknown')
  })
})

describe('isMacOS', () => {
  const originalPlatform = process.platform

  afterEach(() => {
    Object.defineProperty(process, 'platform', { value: originalPlatform })
  })

  it('returns true on macOS', () => {
    Object.defineProperty(process, 'platform', { value: 'darwin' })
    expect(isMacOS()).toBe(true)
  })

  it('returns false on other platforms', () => {
    Object.defineProperty(process, 'platform', { value: 'win32' })
    expect(isMacOS()).toBe(false)
  })
})

describe('isWindows', () => {
  const originalPlatform = process.platform

  afterEach(() => {
    Object.defineProperty(process, 'platform', { value: originalPlatform })
  })

  it('returns true on Windows', () => {
    Object.defineProperty(process, 'platform', { value: 'win32' })
    expect(isWindows()).toBe(true)
  })

  it('returns false on other platforms', () => {
    Object.defineProperty(process, 'platform', { value: 'darwin' })
    expect(isWindows()).toBe(false)
  })
})

describe('isLinux', () => {
  const originalPlatform = process.platform

  afterEach(() => {
    Object.defineProperty(process, 'platform', { value: originalPlatform })
  })

  it('returns true on Linux', () => {
    Object.defineProperty(process, 'platform', { value: 'linux' })
    expect(isLinux()).toBe(true)
  })

  it('returns false on other platforms', () => {
    Object.defineProperty(process, 'platform', { value: 'darwin' })
    expect(isLinux()).toBe(false)
  })
})

describe('getPathSeparator', () => {
  const originalPlatform = process.platform

  afterEach(() => {
    Object.defineProperty(process, 'platform', { value: originalPlatform })
  })

  it('returns semicolon on Windows', () => {
    Object.defineProperty(process, 'platform', { value: 'win32' })
    expect(getPathSeparator()).toBe(';')
  })

  it('returns colon on Unix-like systems', () => {
    Object.defineProperty(process, 'platform', { value: 'darwin' })
    expect(getPathSeparator()).toBe(':')
  })
})

describe('getWindowConfig', () => {
  const originalPlatform = process.platform

  afterEach(() => {
    Object.defineProperty(process, 'platform', { value: originalPlatform })
  })

  it('returns hiddenInset titleBarStyle on macOS', () => {
    Object.defineProperty(process, 'platform', { value: 'darwin' })

    const config = getWindowConfig(true)

    expect(config.titleBarStyle).toBe('hiddenInset')
    expect(config.trafficLightPosition).toEqual({ x: 12, y: 10 })
    expect(config.needsIcon).toBe(false)
  })

  it('returns hidden titleBarStyle on other platforms', () => {
    Object.defineProperty(process, 'platform', { value: 'win32' })

    const config = getWindowConfig(true)

    expect(config.titleBarStyle).toBe('hidden')
    expect(config.trafficLightPosition).toBeUndefined()
    expect(config.needsIcon).toBe(true)
  })

  it('respects hasIcon parameter on non-macOS', () => {
    Object.defineProperty(process, 'platform', { value: 'linux' })

    const configWithIcon = getWindowConfig(true)
    const configWithoutIcon = getWindowConfig(false)

    expect(configWithIcon.needsIcon).toBe(true)
    expect(configWithoutIcon.needsIcon).toBe(false)
  })
})

describe('getVibrancyConfig', () => {
  const originalPlatform = process.platform

  afterEach(() => {
    Object.defineProperty(process, 'platform', { value: originalPlatform })
  })

  it('returns under-window vibrancy on macOS by default', () => {
    Object.defineProperty(process, 'platform', { value: 'darwin' })

    const config = getVibrancyConfig(true)

    expect(config.supported).toBe(true)
    expect(config.type).toBe('under-window')
  })

  it('uses custom vibrancy type on macOS when specified', () => {
    Object.defineProperty(process, 'platform', { value: 'darwin' })

    const config = getVibrancyConfig('sidebar')

    expect(config.type).toBe('sidebar')
  })

  it('uses defaultType on macOS when vibrancy is boolean', () => {
    Object.defineProperty(process, 'platform', { value: 'darwin' })

    const config = getVibrancyConfig(true, 'menu')

    expect(config.type).toBe('menu')
  })

  it('returns acrylic vibrancy on Windows', () => {
    Object.defineProperty(process, 'platform', { value: 'win32' })

    const config = getVibrancyConfig(true)

    expect(config.supported).toBe(true)
    expect(config.type).toBe('acrylic')
  })

  it('returns unsupported on Linux', () => {
    Object.defineProperty(process, 'platform', { value: 'linux' })

    const config = getVibrancyConfig(true)

    expect(config.supported).toBe(false)
    expect(config.type).toBe('')
  })
})
