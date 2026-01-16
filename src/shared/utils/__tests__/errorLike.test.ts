import { describe, expect, it } from 'vitest'
import { isErrorLike, isErrorWithCode, getErrorMessage, isErrnoException } from '../errorLike'

describe('isErrorLike', () => {
  it('returns true for objects with message property', () => {
    expect(isErrorLike({ message: 'test error' })).toBe(true)
    expect(isErrorLike({ message: '', extra: 'data' })).toBe(true)
    expect(isErrorLike(new Error('test'))).toBe(true)
  })

  it('returns false for non-objects', () => {
    expect(isErrorLike(null)).toBe(false)
    expect(isErrorLike(undefined)).toBe(false)
    expect(isErrorLike('string')).toBe(false)
    expect(isErrorLike(123)).toBe(false)
    expect(isErrorLike(true)).toBe(false)
  })

  it('returns false for objects without message property', () => {
    expect(isErrorLike({})).toBe(false)
    expect(isErrorLike({ error: 'test' })).toBe(false)
  })

  it('returns false for objects with non-string message', () => {
    expect(isErrorLike({ message: 123 })).toBe(false)
    expect(isErrorLike({ message: null })).toBe(false)
    expect(isErrorLike({ message: {} })).toBe(false)
  })
})

describe('isErrorWithCode', () => {
  it('returns true for objects with string code property', () => {
    expect(isErrorWithCode({ code: 'ENOENT' })).toBe(true)
    expect(isErrorWithCode({ code: 'ERR_INVALID' })).toBe(true)
  })

  it('returns false for non-objects', () => {
    expect(isErrorWithCode(null)).toBe(false)
    expect(isErrorWithCode(undefined)).toBe(false)
    expect(isErrorWithCode('string')).toBe(false)
  })

  it('returns false for objects without code property', () => {
    expect(isErrorWithCode({})).toBe(false)
    expect(isErrorWithCode({ message: 'test' })).toBe(false)
  })

  it('returns false for objects with non-string code', () => {
    expect(isErrorWithCode({ code: 123 })).toBe(false)
    expect(isErrorWithCode({ code: null })).toBe(false)
  })
})

describe('getErrorMessage', () => {
  it('extracts message from error-like objects', () => {
    expect(getErrorMessage({ message: 'test error' })).toBe('test error')
  })

  it('extracts message from Error instances', () => {
    expect(getErrorMessage(new Error('error message'))).toBe('error message')
  })

  it('converts primitives to string', () => {
    expect(getErrorMessage('string error')).toBe('string error')
    expect(getErrorMessage(123)).toBe('123')
    expect(getErrorMessage(true)).toBe('true')
  })

  it('returns default message for null/undefined', () => {
    expect(getErrorMessage(null)).toBe('unknown error')
    expect(getErrorMessage(undefined)).toBe('unknown error')
  })
})

describe('isErrnoException', () => {
  it('returns true for objects with code and errno', () => {
    expect(isErrnoException({ code: 'ENOENT', errno: -2 })).toBe(true)
  })

  it('returns true for objects with code and path', () => {
    expect(isErrnoException({ code: 'ENOENT', path: '/some/path' })).toBe(true)
  })

  it('returns true for objects with code and syscall', () => {
    expect(isErrnoException({ code: 'ENOENT', syscall: 'open' })).toBe(true)
  })

  it('returns false for objects with only code', () => {
    expect(isErrnoException({ code: 'CUSTOM_ERROR' })).toBe(false)
  })

  it('returns false for objects without code', () => {
    expect(isErrnoException({ errno: -2 })).toBe(false)
    expect(isErrnoException({ path: '/some/path' })).toBe(false)
  })

  it('returns false for non-objects', () => {
    expect(isErrnoException(null)).toBe(false)
    expect(isErrnoException('error')).toBe(false)
  })
})
