import fs from 'node:fs/promises'
import path from 'node:path'

import type { WebContents } from 'electron'

import chokidar, { type FSWatcher } from 'chokidar'

import {
  DOCS_DEBOUNCE_MS,
  DOCS_FILE_POLL_INTERVAL_MS,
  DOCS_FILE_STABILITY_THRESHOLD_MS,
  DOCS_MAX_INLINE_SIZE,
  DOCS_WATCHER_TTL_MS
} from '@shared/config/constants'
import { FS_BASE_KEYS } from '@shared/constants'
import type { DocsWatcherEvent } from '@shared/types/webui'

import { loggerService } from './logger'
import { resolveBaseDir } from './vaults'
import { notify } from '../bridges/notify'

const log = loggerService.child('docs-watcher')

// ============ 常量定义 ============

type VaultKey = string

const DEFAULT_WORKSPACE_KEY = '__default__'

/** 只监听这些文档类型的文件 */
const DOC_EXTENSIONS = new Set(['.md', '.mdx', '.json', '.yaml', '.yml', '.txt'])

// ============ 类型定义 ============

interface WatchEntry {
  watcher: FSWatcher
  baseDir: string
  vaultId: string
  subscribers: Map<number, number>
  /** debounce 定时器：filePath -> timeout */
  debounceTimers: Map<string, NodeJS.Timeout>
  /** TTL 关闭定时器 */
  ttlTimer?: NodeJS.Timeout
}

// ============ 辅助函数 ============

/**
 * Helper to dispatch docs events
 */
function notifyDocs(contentsId: number, payload: DocsWatcherEvent): void {
  notify('docs', contentsId, payload)
}

function toVaultKey(projectId: string): VaultKey {
  const trimmed = projectId.trim()
  if (trimmed.length > 0) {
    return trimmed
  }
  return DEFAULT_WORKSPACE_KEY
}

/**
 * 检查文件是否为文档类型
 */
function isDocFile(filePath: string): boolean {
  const ext = path.extname(filePath).toLowerCase()
  return DOC_EXTENSIONS.has(ext)
}

/**
 * 读取文件内容（带大文件保护）
 */
async function readFileContent(filePath: string): Promise<string | undefined> {
  const fileStat = await fs.stat(filePath).catch(function () {
    return null
  })
  if (!fileStat || !fileStat.isFile()) {
    return undefined
  }

  // 大文件保护：超过阈值不内联 content
  if (fileStat.size > DOCS_MAX_INLINE_SIZE) {
    log.debug('large-file-skipped-inline', { filePath, size: fileStat.size })
    return undefined
  }

  return fs.readFile(filePath, 'utf8').catch(function () {
    return undefined
  })
}

// ============ 模块状态 ============

const watchers = new Map<VaultKey, WatchEntry>()
const contentsToProjects = new Map<number, Set<VaultKey>>()

// ============ 广播文件事件 ============

/**
 * 广播文件事件给所有订阅者
 */
function broadcastFileEvent(
  key: VaultKey,
  vaultId: string,
  baseDir: string,
  changeType: 'add' | 'change' | 'unlink',
  filePath: string
): void {
  const rel = path.relative(baseDir, filePath)
  if (!rel || rel.startsWith('..')) {
    return
  }

  const normalized = rel.split(path.sep).join('/')

  broadcast(key, {
    vaultId,
    kind: 'file',
    changeType,
    path: normalized,
    updatedAt: Date.now()
  })
}

// ============ 处理文件变更事件 ============

/**
 * 处理文件变更事件
 */
async function handleFileChange(
  key: VaultKey,
  vaultId: string,
  baseDir: string,
  changeType: 'add' | 'change' | 'unlink',
  filePath: string
): Promise<void> {
  // unlink 不需要读取内容
  if (changeType === 'unlink') {
    broadcastFileEvent(key, vaultId, baseDir, changeType, filePath)
    return
  }

  const content = await readFileContent(filePath)
  const rel = path.relative(baseDir, filePath)
  if (!rel || rel.startsWith('..')) {
    return
  }

  broadcast(key, {
    vaultId,
    kind: 'file',
    changeType,
    path: rel.split(path.sep).join('/'),
    updatedAt: Date.now(),
    content
  })
}

/**
 * 带错误处理的文件事件发送
 */
async function emitFileEventWithErrorHandling(
  key: VaultKey,
  vaultId: string,
  baseDir: string,
  changeType: 'add' | 'change' | 'unlink',
  filePath: string
): Promise<void> {
  try {
    await handleFileChange(key, vaultId, baseDir, changeType, filePath)
  } catch (error) {
    log.error('emit-file-event-failed', {
      changeType,
      filePath,
      error: (error as Error)?.message
    })
    broadcast(key, {
      vaultId,
      kind: 'error',
      message: (error as Error)?.message || `Failed to handle docs ${changeType} event`
    })
  }
}

// ============ Watcher 生命周期管理 ============

/**
 * 创建新的文件监听器
 */
async function createWatcher(key: VaultKey, vaultId: string): Promise<WatchEntry> {
  const baseDir = await resolveBaseDir(FS_BASE_KEYS.RANTNOTE, vaultId)
  const stat = await fs.stat(baseDir).catch(function () {
    return null
  })
  if (!stat || !stat.isDirectory()) {
    throw new Error(`${FS_BASE_KEYS.RANTNOTE} directory not found at ${baseDir}`)
  }

  log.info('watcher-creating', { key, baseDir })

  const watcher = chokidar.watch(baseDir, {
    ignoreInitial: true,
    persistent: true,
    depth: 6,
    ignored: ['**/.DS_Store', '**/node_modules/**', '**/*.swp', '**/*.tmp', '**/~$*'],
    awaitWriteFinish: {
      stabilityThreshold: DOCS_FILE_STABILITY_THRESHOLD_MS,
      pollInterval: DOCS_FILE_POLL_INTERVAL_MS
    }
  })

  const entry: WatchEntry = {
    watcher,
    baseDir,
    vaultId,
    subscribers: new Map(),
    debounceTimers: new Map()
  }

  /**
   * Debounce 包装：同一文件短时间内多次变更只发一次事件
   */
  function scheduleFileEvent(changeType: 'add' | 'change' | 'unlink', filePath: string): void {
    // 文件类型过滤：只处理文档文件
    if (!isDocFile(filePath)) {
      return
    }

    // 清除之前的 debounce 定时器
    const existingTimer = entry.debounceTimers.get(filePath)
    if (existingTimer) {
      clearTimeout(existingTimer)
    }

    // 设置新的 debounce 定时器
    const timer = setTimeout(function () {
      entry.debounceTimers.delete(filePath)
      void emitFileEventWithErrorHandling(key, vaultId, baseDir, changeType, filePath)
    }, DOCS_DEBOUNCE_MS)

    entry.debounceTimers.set(filePath, timer)
  }

  // 设置事件监听器
  watcher.on('add', function (filePath: string) {
    scheduleFileEvent('add', filePath)
  })

  watcher.on('change', function (filePath: string) {
    scheduleFileEvent('change', filePath)
  })

  watcher.on('unlink', function (filePath: string) {
    // unlink 也需要文件类型过滤
    if (!isDocFile(filePath)) {
      return
    }
    // unlink 不需要 debounce，直接发送
    broadcastFileEvent(key, vaultId, baseDir, 'unlink', filePath)
  })

  watcher.on('ready', function () {
    log.info('watcher-ready', { key, baseDir })
    broadcast(key, {
      vaultId,
      kind: 'ready',
      root: baseDir
    })
  })

  watcher.on('error', function (error) {
    log.error('watcher-error', { key, error: (error as Error)?.message })
    broadcast(key, {
      vaultId,
      kind: 'error',
      message: (error as Error)?.message || 'docs watcher error'
    })
  })

  watchers.set(key, entry)
  return entry
}

async function ensureWatcher(key: VaultKey, vaultId: string): Promise<WatchEntry> {
  const existing = watchers.get(key)
  if (existing) {
    // 取消 TTL 定时器（有新订阅进来了）
    if (existing.ttlTimer) {
      clearTimeout(existing.ttlTimer)
      existing.ttlTimer = undefined
    }
    return existing
  }
  return createWatcher(key, vaultId)
}

function broadcast(key: VaultKey, payload: DocsWatcherEvent): void {
  const entry = watchers.get(key)
  if (!entry) return
  for (const [contentsId] of entry.subscribers) {
    notifyDocs(contentsId, payload)
  }
  if (entry.subscribers.size === 0) {
    scheduleWatcherClose(key)
  }
}

/**
 * 延迟关闭 watcher（TTL 机制）
 * 避免用户频繁打开/关闭面板时反复创建销毁 watcher
 */
function scheduleWatcherClose(key: VaultKey): void {
  const entry = watchers.get(key)
  if (!entry) return

  // 已有 TTL 定时器，不重复设置
  if (entry.ttlTimer) return

  entry.ttlTimer = setTimeout(function () {
    // 再次检查是否还是无订阅
    if (entry.subscribers.size === 0) {
      void doStopWatcher(key)
    }
  }, DOCS_WATCHER_TTL_MS)
}

/**
 * 立即关闭 watcher（内部使用）
 */
async function doStopWatcher(key: VaultKey): Promise<void> {
  const entry = watchers.get(key)
  if (!entry) return

  log.info('watcher-closing', { key })

  // 清理所有 debounce 定时器
  for (const timer of entry.debounceTimers.values()) {
    clearTimeout(timer)
  }
  entry.debounceTimers.clear()

  // 清理 TTL 定时器
  if (entry.ttlTimer) {
    clearTimeout(entry.ttlTimer)
  }

  watchers.delete(key)
  await entry.watcher.close().catch(function (err) {
    log.warn('Failed to close file watcher', { key, error: err?.message })
  })
}

export async function addDocsSubscriber(vaultId: string, contents: WebContents): Promise<void> {
  const key = toVaultKey(vaultId)
  const entry = await ensureWatcher(key, vaultId)
  const currentCount = entry.subscribers.get(contents.id) ?? 0
  entry.subscribers.set(contents.id, currentCount + 1)

  if (!contentsToProjects.has(contents.id)) {
    contentsToProjects.set(contents.id, new Set())
    contents.once('destroyed', function () {
      cleanupContents(contents.id)
    })
  }

  contentsToProjects.get(contents.id)?.add(key)
}

export function removeDocsSubscriber(vaultId: string, contentsId: number): void {
  const key = toVaultKey(vaultId)
  const entry = watchers.get(key)
  if (!entry) return
  const currentCount = entry.subscribers.get(contentsId)
  if (!currentCount) return

  if (currentCount <= 1) {
    entry.subscribers.delete(contentsId)
    const mapping = contentsToProjects.get(contentsId)
    mapping?.delete(key)
    if (mapping && mapping.size === 0) {
      contentsToProjects.delete(contentsId)
    }
  } else {
    entry.subscribers.set(contentsId, currentCount - 1)
  }

  // 使用 TTL 机制延迟关闭，而不是立即关闭
  if (entry.subscribers.size === 0) {
    scheduleWatcherClose(key)
  }
}

function cleanupContents(contentsId: number): void {
  const keys = contentsToProjects.get(contentsId)
  if (!keys) return
  for (const key of keys) {
    const entry = watchers.get(key)
    entry?.subscribers.delete(contentsId)
    // 使用 TTL 机制延迟关闭
    if (entry && entry.subscribers.size === 0) {
      scheduleWatcherClose(key)
    }
  }
  contentsToProjects.delete(contentsId)
}

// 旧的 IPC 订阅桥已移除；请通过 oRPC: docs.subscribe / docs.unsubscribe 使用。
