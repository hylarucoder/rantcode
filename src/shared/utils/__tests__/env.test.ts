import { describe, expect, it, beforeEach, afterEach } from 'vitest'
import { buildEnv, buildEnvWithPath, buildEnvWithCustom } from '../env'

describe('buildEnv', () => {
  const originalEnv = process.env

  beforeEach(() => {
    process.env = { ...originalEnv }
  })

  afterEach(() => {
    process.env = originalEnv
  })

  it('inherits process.env by default', () => {
    process.env.TEST_VAR = 'test-value'

    const result = buildEnv()

    expect(result.TEST_VAR).toBe('test-value')
  })

  it('sets NO_COLOR to disable CLI colors', () => {
    const result = buildEnv()

    expect(result.NO_COLOR).toBe('1')
  })

  it('accepts custom base environment', () => {
    const customBase = { CUSTOM: 'value' } as NodeJS.ProcessEnv

    const result = buildEnv(customBase)

    expect(result.CUSTOM).toBe('value')
    expect(result.NO_COLOR).toBe('1')
  })

  it('does not mutate the base environment', () => {
    const customBase = { EXISTING: 'value' } as NodeJS.ProcessEnv

    buildEnv(customBase)

    expect(customBase).not.toHaveProperty('NO_COLOR')
  })
})

describe('buildEnvWithPath', () => {
  const originalEnv = process.env
  const originalPlatform = process.platform

  beforeEach(() => {
    process.env = { ...originalEnv, PATH: '/usr/bin:/bin' }
  })

  afterEach(() => {
    process.env = originalEnv
    Object.defineProperty(process, 'platform', { value: originalPlatform })
  })

  it('prepends extra paths to PATH', () => {
    const result = buildEnvWithPath(['/custom/bin', '/another/bin'])

    expect(result.PATH).toBe('/custom/bin:/another/bin:/usr/bin:/bin')
  })

  it('handles empty extra paths', () => {
    const result = buildEnvWithPath([])

    expect(result.PATH).toBe('/usr/bin:/bin')
  })

  it('uses semicolon separator on Windows', () => {
    Object.defineProperty(process, 'platform', { value: 'win32' })
    process.env.PATH = 'C:\\Windows;C:\\System'

    const result = buildEnvWithPath(['C:\\Custom'])

    expect(result.PATH).toBe('C:\\Custom;C:\\Windows;C:\\System')
  })

  it('includes NO_COLOR from buildEnv', () => {
    const result = buildEnvWithPath(['/custom/bin'])

    expect(result.NO_COLOR).toBe('1')
  })

  it('handles undefined PATH in base', () => {
    const customBase = {} as NodeJS.ProcessEnv

    const result = buildEnvWithPath(['/custom/bin'], customBase)

    expect(result.PATH).toBe('/custom/bin')
  })

  it('filters empty path segments', () => {
    process.env.PATH = '/usr/bin::/bin:'

    const result = buildEnvWithPath(['/custom/bin'])

    expect(result.PATH).toBe('/custom/bin:/usr/bin:/bin')
  })
})

describe('buildEnvWithCustom', () => {
  const originalEnv = process.env

  beforeEach(() => {
    process.env = { ...originalEnv }
  })

  afterEach(() => {
    process.env = originalEnv
  })

  it('merges custom environment variables', () => {
    const result = buildEnvWithCustom({ CUSTOM_VAR: 'custom-value' })

    expect(result.CUSTOM_VAR).toBe('custom-value')
  })

  it('custom variables override base variables', () => {
    process.env.OVERRIDE_ME = 'original'

    const result = buildEnvWithCustom({ OVERRIDE_ME: 'overridden' })

    expect(result.OVERRIDE_ME).toBe('overridden')
  })

  it('includes NO_COLOR from buildEnv', () => {
    const result = buildEnvWithCustom({ CUSTOM: 'value' })

    expect(result.NO_COLOR).toBe('1')
  })

  it('preserves existing environment variables', () => {
    process.env.EXISTING = 'preserved'

    const result = buildEnvWithCustom({ NEW: 'added' })

    expect(result.EXISTING).toBe('preserved')
    expect(result.NEW).toBe('added')
  })

  it('accepts custom base environment', () => {
    const customBase = { BASE_VAR: 'base' } as NodeJS.ProcessEnv

    const result = buildEnvWithCustom({ CUSTOM: 'custom' }, customBase)

    expect(result.BASE_VAR).toBe('base')
    expect(result.CUSTOM).toBe('custom')
  })
})
