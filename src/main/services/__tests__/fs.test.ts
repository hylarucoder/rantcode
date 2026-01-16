import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { _internals, ensureWithinBase, relSafe, resolvePathInBase, toSlash } from '../fs'

describe('toSlash', () => {
  it('转换路径分隔符为 /', () => {
    // 在所有平台上测试
    expect(toSlash('a/b/c')).toBe('a/b/c')
  })

  it('处理空字符串', () => {
    expect(toSlash('')).toBe('')
  })

  it('处理单层路径', () => {
    expect(toSlash('file.txt')).toBe('file.txt')
  })
})

describe('relSafe', () => {
  it('返回相对路径', () => {
    const result = relSafe('/root/dir', '/root/dir/sub/file.txt')
    expect(result).toBe('sub/file.txt')
  })

  it('根目录返回空路径时返回绝对路径', () => {
    const result = relSafe('/root/dir', '/root/dir')
    // 空相对路径返回目标路径
    expect(result).toBe('/root/dir')
  })

  it('目标在根目录外时返回绝对路径', () => {
    const result = relSafe('/root/dir', '/other/path')
    expect(result).toBe('/other/path')
  })

  it('处理嵌套子目录', () => {
    const result = relSafe('/root', '/root/a/b/c/file.md')
    expect(result).toBe('a/b/c/file.md')
  })
})

describe('ensureWithinBase', () => {
  it('正常路径返回解析后的绝对路径', () => {
    const base = '/root/vault'
    const result = ensureWithinBase(base, '/root/vault/notes/file.md')
    expect(result).toBe(join('/root/vault/notes/file.md'))
  })

  it('相对路径逃逸时抛出错误', () => {
    const base = '/root/vault'
    expect(() => ensureWithinBase(base, '/root/vault/../secrets')).toThrow('path escapes base')
  })

  it('绝对路径逃逸时抛出错误', () => {
    const base = '/root/vault'
    expect(() => ensureWithinBase(base, '/etc/passwd')).toThrow('path escapes base')
  })

  it('多层 .. 逃逸时抛出错误', () => {
    const base = '/root/vault'
    expect(() => ensureWithinBase(base, '/root/vault/../../etc/passwd')).toThrow(
      'path escapes base'
    )
  })

  it('允许 base 内的 .. 路径', () => {
    const base = '/root/vault'
    // /root/vault/a/../b 解析后仍在 base 内
    const result = ensureWithinBase(base, '/root/vault/a/../b')
    expect(result).toBe(join('/root/vault/b'))
  })
})

describe('resolvePathInBase', () => {
  it('解析相对路径', () => {
    const result = resolvePathInBase('/root/vault', 'notes/file.md')
    expect(result).toBe(join('/root/vault/notes/file.md'))
  })

  it('移除前导斜杠', () => {
    const result = resolvePathInBase('/root/vault', '/notes/file.md')
    expect(result).toBe(join('/root/vault/notes/file.md'))
  })

  it('移除多个前导斜杠', () => {
    const result = resolvePathInBase('/root/vault', '///notes/file.md')
    expect(result).toBe(join('/root/vault/notes/file.md'))
  })

  it('空路径返回 base', () => {
    const result = resolvePathInBase('/root/vault', '')
    expect(result).toBe(join('/root/vault'))
  })

  it('路径逃逸时抛出错误', () => {
    expect(() => resolvePathInBase('/root/vault', '../secrets')).toThrow('path escapes base')
  })

  it('处理 null/undefined', () => {
    // @ts-expect-error 测试运行时行为
    const result = resolvePathInBase('/root/vault', null)
    expect(result).toBe(join('/root/vault'))
  })
})

describe('IGNORED_DIRS', () => {
  const { IGNORED_DIRS } = _internals

  it('包含常见的忽略目录', () => {
    expect(IGNORED_DIRS.has('node_modules')).toBe(true)
    expect(IGNORED_DIRS.has('.git')).toBe(true)
    expect(IGNORED_DIRS.has('dist')).toBe(true)
    expect(IGNORED_DIRS.has('build')).toBe(true)
  })

  it('不包含普通目录', () => {
    expect(IGNORED_DIRS.has('src')).toBe(false)
    expect(IGNORED_DIRS.has('notes')).toBe(false)
    expect(IGNORED_DIRS.has('docs')).toBe(false)
  })
})
