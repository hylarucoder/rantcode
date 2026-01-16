import type { Dirent } from 'node:fs'
import * as fs from 'node:fs/promises'
import * as path from 'node:path'

import { DEFAULT_FS_BASE, type FsBase } from '@shared/constants'
import type { FsFile, FsTreeNode } from '@shared/orpc/schemas'

import { loggerService } from './logger'
import { getActiveBaseDir } from './vaults'

const log = loggerService.child('fs')

const IGNORED_DIRS = new Set<string>([
  'node_modules',
  '.git',
  'dist',
  'out',
  'build',
  'coverage',
  '.next',
  '.nuxt',
  'target',
  'vendor',
  '.cache'
])

// 导出用于测试
export const _internals = {
  IGNORED_DIRS
}

export function toSlash(p: string): string {
  return p.split(path.sep).join('/')
}

export function relSafe(rootDir: string, target: string): string {
  const rel = path.relative(path.resolve(rootDir), path.resolve(target))
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    return toSlash(target)
  }
  return toSlash(rel)
}

export function ensureWithinBase(baseDir: string, target: string): string {
  const normalizedBase = path.resolve(baseDir)
  const normalizedTarget = path.resolve(target)
  const rel = path.relative(normalizedBase, normalizedTarget)
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error('path escapes base')
  }
  return normalizedTarget
}

export function resolvePathInBase(baseDir: string, relPath: string): string {
  const normalizedBase = path.resolve(baseDir)
  const sanitized = (relPath ?? '').replace(/^[/\\]+/g, '')
  const target = path.resolve(normalizedBase, sanitized)
  return ensureWithinBase(normalizedBase, target)
}

async function buildTree(rootDir: string, dir: string, depth: number): Promise<FsTreeNode> {
  const node: FsTreeNode = {
    path: relSafe(rootDir, dir),
    name: path.basename(dir),
    dir: true,
    children: []
  }
  if (depth <= 0) return node

  let entries: Dirent[]
  try {
    entries = await fs.readdir(dir, { withFileTypes: true })
  } catch {
    return node
  }

  const filtered = entries.filter(function (entry) {
    if (entry.name.startsWith('.')) return false
    if (entry.isDirectory() && IGNORED_DIRS.has(entry.name)) return false
    return true
  })
  filtered.sort(function (a, b) {
    if (a.isDirectory() !== b.isDirectory()) {
      return a.isDirectory() ? -1 : 1
    }
    return a.name.toLowerCase().localeCompare(b.name.toLowerCase())
  })

  for (const entry of filtered) {
    const entryPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      const child = await buildTree(rootDir, entryPath, depth - 1)
      node.children?.push(child)
    } else {
      node.children?.push({
        path: relSafe(rootDir, entryPath),
        name: entry.name,
        dir: false
      })
    }
  }

  return node
}

export class FsService {
  async tree(opts?: { base?: FsBase; depth?: number }): Promise<FsTreeNode> {
    log.debug('tree', { base: opts?.base, depth: opts?.depth })
    const baseKey = opts?.base ?? DEFAULT_FS_BASE
    let depth = typeof opts?.depth === 'number' ? opts.depth : 2
    if (depth <= 0 || depth > 8) {
      depth = 2
    }
    const baseDir = await getActiveBaseDir(baseKey)
    log.debug('tree resolved', { baseDir })

    let stat: Awaited<ReturnType<typeof fs.stat>> | null = null
    try {
      stat = await fs.stat(baseDir)
    } catch (err) {
      throw new Error(
        `base directory not accessible: ${baseDir} (${(err as NodeJS.ErrnoException).code ?? 'unknown'})`
      )
    }
    if (!stat.isDirectory()) {
      throw new Error(`base path is not a directory: ${baseDir}`)
    }
    return buildTree(baseDir, baseDir, depth)
  }

  async read(opts: { base?: FsBase; path: string }): Promise<FsFile> {
    if (!opts?.path) {
      throw new Error('path is required')
    }
    const baseDir = await getActiveBaseDir(opts.base ?? DEFAULT_FS_BASE)
    const absPath = resolvePathInBase(baseDir, opts.path)

    let stat: Awaited<ReturnType<typeof fs.stat>> | null = null
    try {
      stat = await fs.stat(absPath)
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code
      if (code === 'ENOENT') {
        throw new Error(`file not found: ${opts.path}`)
      }
      throw new Error(`file not accessible: ${opts.path} (${code ?? 'unknown'})`)
    }
    if (!stat.isFile()) {
      throw new Error(`path is not a file: ${opts.path}`)
    }
    const content = await fs.readFile(absPath, 'utf8')
    return {
      path: relSafe(baseDir, absPath),
      content
    }
  }

  async write(opts: { base?: FsBase; path: string; content: string }): Promise<{ ok: boolean }> {
    if (!opts?.path) {
      throw new Error('path is required')
    }
    if (typeof opts.content !== 'string') {
      throw new Error('content is required')
    }
    const baseDir = await getActiveBaseDir(opts.base ?? DEFAULT_FS_BASE)
    const absPath = resolvePathInBase(baseDir, opts.path)
    // 确保父目录存在
    const dir = path.dirname(absPath)
    await fs.mkdir(dir, { recursive: true })
    await fs.writeFile(absPath, opts.content, 'utf8')
    return { ok: true }
  }

  async remove(opts: { base?: FsBase; path: string }): Promise<{ ok: boolean }> {
    if (!opts?.path) {
      throw new Error('path is required')
    }
    const baseDir = await getActiveBaseDir(opts.base ?? DEFAULT_FS_BASE)
    const absPath = resolvePathInBase(baseDir, opts.path)
    await fs.unlink(absPath)
    return { ok: true }
  }

  /**
   * 创建新文件或目录
   */
  async create(opts: { base?: FsBase; path: string; isDir?: boolean }): Promise<{ ok: boolean }> {
    if (!opts?.path) {
      throw new Error('path is required')
    }
    const baseDir = await getActiveBaseDir(opts.base ?? DEFAULT_FS_BASE)
    const absPath = resolvePathInBase(baseDir, opts.path)

    if (opts.isDir) {
      await fs.mkdir(absPath, { recursive: true })
    } else {
      // 确保父目录存在
      const dir = path.dirname(absPath)
      await fs.mkdir(dir, { recursive: true })
      // 创建空文件
      await fs.writeFile(absPath, '', 'utf8')
    }
    return { ok: true }
  }

  /**
   * 重命名文件或目录
   */
  async rename(opts: {
    base?: FsBase
    oldPath: string
    newPath: string
  }): Promise<{ ok: boolean }> {
    if (!opts?.oldPath || !opts?.newPath) {
      throw new Error('oldPath and newPath are required')
    }
    const baseDir = await getActiveBaseDir(opts.base ?? DEFAULT_FS_BASE)
    const absOldPath = resolvePathInBase(baseDir, opts.oldPath)
    const absNewPath = resolvePathInBase(baseDir, opts.newPath)
    await fs.rename(absOldPath, absNewPath)
    return { ok: true }
  }

  /**
   * 删除目录（递归）
   */
  async removeDir(opts: { base?: FsBase; path: string }): Promise<{ ok: boolean }> {
    if (!opts?.path) {
      throw new Error('path is required')
    }
    const baseDir = await getActiveBaseDir(opts.base ?? DEFAULT_FS_BASE)
    const absPath = resolvePathInBase(baseDir, opts.path)
    await fs.rm(absPath, { recursive: true, force: true })
    return { ok: true }
  }

  /**
   * 移动文件或目录到新位置
   */
  async move(opts: {
    base?: FsBase
    from: string
    toDir: string
  }): Promise<{ ok: boolean; newPath: string }> {
    if (!opts?.from || !opts?.toDir) {
      throw new Error('from and toDir are required')
    }
    const baseDir = await getActiveBaseDir(opts.base ?? DEFAULT_FS_BASE)
    const absFrom = resolvePathInBase(baseDir, opts.from)
    const absToDir = resolvePathInBase(baseDir, opts.toDir)

    // 确保目标目录存在
    await fs.mkdir(absToDir, { recursive: true })

    // 获取文件名
    const fileName = path.basename(absFrom)
    const absTo = path.join(absToDir, fileName)

    // 检查目标是否已存在
    try {
      await fs.access(absTo)
      throw new Error(`目标已存在: ${opts.toDir}/${fileName}`)
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw err
      }
    }

    await fs.rename(absFrom, absTo)
    const newPath = relSafe(baseDir, absTo)
    return { ok: true, newPath }
  }
}
