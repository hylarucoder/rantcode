import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { withTimeout, spawnWithTimeout, killWithTimeout } from '../timeout'

describe('withTimeout', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('resolves with promise result when promise completes before timeout', async () => {
    const promise = Promise.resolve('success')
    const resultPromise = withTimeout(promise, 1000)

    await vi.runAllTimersAsync()
    const result = await resultPromise

    expect(result).toBe('success')
  })

  it('returns undefined when promise times out', async () => {
    const neverResolves = new Promise(() => {})
    const resultPromise = withTimeout(neverResolves, 100)

    vi.advanceTimersByTime(100)
    const result = await resultPromise

    expect(result).toBeUndefined()
  })

  it('returns custom timeout value when specified', async () => {
    const neverResolves = new Promise<string>(() => {})
    const resultPromise = withTimeout(neverResolves, 100, 'timeout-fallback')

    vi.advanceTimersByTime(100)
    const result = await resultPromise

    expect(result).toBe('timeout-fallback')
  })

  it('clears timer when promise resolves before timeout', async () => {
    const clearTimeoutSpy = vi.spyOn(global, 'clearTimeout')
    const promise = Promise.resolve('fast')

    await withTimeout(promise, 1000)

    expect(clearTimeoutSpy).toHaveBeenCalled()
  })

  it('handles rejected promises', async () => {
    const error = new Error('test error')
    const promise = Promise.reject(error)

    await expect(withTimeout(promise, 1000)).rejects.toThrow('test error')
  })
})

describe('spawnWithTimeout', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('resolves with spawn result when completed in time', async () => {
    const spawnFn = (resolve: (value: string | undefined) => void) => {
      setTimeout(() => resolve('spawn result'), 50)
    }

    const resultPromise = spawnWithTimeout(spawnFn, 1000)
    vi.advanceTimersByTime(50)
    const result = await resultPromise

    expect(result).toBe('spawn result')
  })

  it('returns undefined when spawn times out', async () => {
    const spawnFn = () => {
      // Never resolves
    }

    const resultPromise = spawnWithTimeout(spawnFn, 100)
    vi.advanceTimersByTime(100)
    const result = await resultPromise

    expect(result).toBeUndefined()
  })

  it('rejects when spawn resolves with undefined', async () => {
    const spawnFn = (resolve: (value: string | undefined) => void) => {
      resolve(undefined)
    }

    const resultPromise = spawnWithTimeout(spawnFn, 1000)

    // spawnWithTimeout treats undefined as rejection, so it will reject
    // which then is caught by withTimeout and returns undefined
    await expect(resultPromise).rejects.toBeUndefined()
  })
})

describe('killWithTimeout', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('executes kill function', async () => {
    const killFn = vi.fn()

    const resultPromise = killWithTimeout(killFn, 1000)
    await vi.runAllTimersAsync()
    await resultPromise

    expect(killFn).toHaveBeenCalled()
  })

  it('uses default timeout of 1500ms', async () => {
    const killFn = vi.fn()

    const resultPromise = killWithTimeout(killFn)
    await vi.runAllTimersAsync()
    await resultPromise

    expect(killFn).toHaveBeenCalled()
  })

  it('handles async kill functions', async () => {
    const killFn = vi.fn().mockResolvedValue(undefined)

    await killWithTimeout(killFn, 1000)

    expect(killFn).toHaveBeenCalled()
  })

  it('completes even if kill function hangs', async () => {
    const killFn = (): Promise<void> => new Promise(() => {}) // Never resolves

    const resultPromise = killWithTimeout(killFn, 100)
    vi.advanceTimersByTime(100)
    const result = await resultPromise

    expect(result).toBeUndefined()
  })
})
