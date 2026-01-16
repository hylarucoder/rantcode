import { randomUUID } from 'node:crypto'
import * as fs from 'node:fs/promises'
import * as path from 'node:path'

import { BrowserWindow, dialog } from 'electron'

import { DEFAULT_FS_BASE, FS_BASE_KEYS, type FsBase } from '@shared/constants'
import type { CreateVaultInput, UpdateVaultInput, VaultInfo } from '@shared/orpc/schemas'
import { getErrorMessage, isErrnoException } from '@shared/utils/errorLike'

import { loggerService } from './logger'
import { getProjectsStorePath as getProjectsStorePathFromPaths } from './paths'
import { vaultContextManager } from './vaultContext'

type VaultRecord = VaultInfo

const vaultStoreLog = loggerService.child('vaults.store')

function getVaultsStorePath(): string {
  return getProjectsStorePathFromPaths()
}

/**
 * 内存缓存 + 原子写入的 vaults store
 * 避免每次操作都读写整个文件
 */
class VaultStore {
  private cache: VaultRecord[] | null = null
  private writeQueue: Promise<void> = Promise.resolve()

  /**
   * 从缓存或文件读取笔记库列表
   */
  async read(): Promise<VaultRecord[]> {
    if (this.cache !== null) {
      return this.cache
    }

    const file = getVaultsStorePath()
    const t0 = Date.now()
    try {
      const raw = await fs.readFile(file, 'utf8')
      const parsed = JSON.parse(raw) as VaultRecord[]
      const dt = Date.now() - t0

      if (!Array.isArray(parsed)) {
        vaultStoreLog.warn('vaults store invalid payload', {
          file,
          durationMs: dt,
          size: raw.length
        })
        this.cache = []
        return []
      }

      this.cache = parsed

      if (dt > 50) {
        vaultStoreLog.debug('vaults store loaded slowly', {
          file,
          durationMs: dt,
          size: raw.length,
          records: parsed.length
        })
      }
      return parsed
    } catch (err: unknown) {
      const dt = Date.now() - t0
      if (isErrnoException(err) && err.code === 'ENOENT') {
        vaultStoreLog.debug('vaults store missing, initializing empty list', {
          file,
          durationMs: dt
        })
        this.cache = []
        return []
      }
      vaultStoreLog.error('failed to read vaults store', {
        file,
        durationMs: dt,
        message: getErrorMessage(err)
      })
      throw err
    }
  }

  /**
   * 原子写入笔记库列表（先写临时文件，再重命名）
   */
  private async writeAtomic(vaults: VaultRecord[]): Promise<void> {
    const file = getVaultsStorePath()
    const tmpFile = `${file}.tmp`
    const t0 = Date.now()
    const payload = JSON.stringify(vaults, null, 2)

    try {
      await fs.mkdir(path.dirname(file), { recursive: true })
      await fs.writeFile(tmpFile, payload, 'utf8')
      await fs.rename(tmpFile, file)

      const dt = Date.now() - t0
      this.cache = vaults

      vaultStoreLog.debug('vaults store saved', {
        file,
        durationMs: dt,
        size: payload.length,
        records: vaults.length
      })
    } catch (err: unknown) {
      const dt = Date.now() - t0
      vaultStoreLog.error('failed to write vaults store', {
        file,
        durationMs: dt,
        size: payload.length,
        records: vaults.length,
        message: getErrorMessage(err)
      })
      throw err
    }
  }

  /**
   * 入队写入操作，保证顺序和并发安全
   */
  enqueueWrite(vaults: VaultRecord[]): Promise<void> {
    this.writeQueue = this.writeQueue.then(() => this.writeAtomic(vaults))
    return this.writeQueue
  }

  /**
   * 使缓存失效，强制下次从文件读取
   */
  invalidate(): void {
    this.cache = null
  }
}

const vaultStore = new VaultStore()

/**
 * 使 vaultStore 缓存失效（仅用于测试）
 */
export function _resetVaultStoreForTesting(): void {
  vaultStore.invalidate()
}

export async function resolveVaultById(id: string): Promise<VaultRecord | undefined> {
  const vaults = await vaultStore.read()
  return vaults.find(function (v) {
    return v.id === id
  })
}

function normalizeRepoPath(repoPath: string): string {
  return path.resolve(repoPath.trim())
}

async function ensureDirectoryExists(dirPath: string): Promise<void> {
  let stat: Awaited<ReturnType<typeof fs.stat>> | null = null
  try {
    stat = await fs.stat(dirPath)
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code
    if (code === 'ENOENT') {
      throw new Error(`Directory not found: ${dirPath}`)
    }
    throw new Error(`Directory not accessible: ${dirPath} (${code ?? 'unknown'})`)
  }
  if (!stat.isDirectory()) {
    throw new Error(`Path is not a directory: ${dirPath}`)
  }
}

async function ensureOrCreateDirectory(dirPath: string): Promise<void> {
  let stat: Awaited<ReturnType<typeof fs.stat>> | null = null
  try {
    stat = await fs.stat(dirPath)
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code
    if (code === 'ENOENT') {
      // 目录不存在，创建它
      await fs.mkdir(dirPath, { recursive: true })
      return
    }
    throw new Error(`Path not accessible: ${dirPath} (${code ?? 'unknown'})`)
  }
  if (!stat.isDirectory()) {
    throw new Error(`Path is not a directory: ${dirPath}`)
  }
}

export async function resolveVaultRoot(vaultId: string): Promise<string> {
  const existing = await resolveVaultById(vaultId)
  if (!existing) {
    throw new Error(`Vault ${vaultId} not found`)
  }
  await ensureDirectoryExists(existing.repoPath)
  return normalizeRepoPath(existing.repoPath)
}

export async function resolveBaseDir(
  baseKey: FsBase | undefined,
  vaultId: string
): Promise<string> {
  const root = path.resolve(await resolveVaultRoot(vaultId))
  const key = baseKey ?? DEFAULT_FS_BASE
  switch (key) {
    case FS_BASE_KEYS.VAULT_ROOT:
      return root
    case FS_BASE_KEYS.RANTNOTE: {
      const dir = path.join(root, FS_BASE_KEYS.RANTNOTE)
      await ensureOrCreateDirectory(dir)
      return dir
    }
    default:
      throw new Error('invalid base')
  }
}

/**
 * 设置当前活跃的 vault
 */
export function setActiveVault(vaultId: string): void {
  vaultContextManager.setActiveVault(vaultId)
}

/**
 * 获取当前活跃的 vault ID
 */
export function getActiveVault(): string | null {
  return vaultContextManager.getActiveVault()
}

/**
 * 获取当前活跃 vault 的根目录
 * 自动从 vaultContextManager 获取 vaultId
 */
export async function getActiveVaultRoot(): Promise<string> {
  const vaultId = vaultContextManager.getActiveVaultOrThrow()
  return resolveVaultRoot(vaultId)
}

/**
 * 获取当前活跃 vault 的 base 目录
 * 自动从 vaultContextManager 获取 vaultId
 */
export async function getActiveBaseDir(baseKey?: FsBase): Promise<string> {
  const vaultId = vaultContextManager.getActiveVaultOrThrow()
  return resolveBaseDir(baseKey, vaultId)
}

export class VaultService {
  async list(): Promise<VaultInfo[]> {
    return vaultStore.read()
  }

  async add(input: CreateVaultInput): Promise<VaultInfo> {
    if (!input?.repoPath) {
      throw new Error('repoPath is required')
    }
    const repoPath = normalizeRepoPath(input.repoPath)
    await ensureDirectoryExists(repoPath)
    const vaults = await vaultStore.read()
    const duplicate = vaults.find(function (v) {
      return normalizeRepoPath(v.repoPath) === repoPath
    })
    if (duplicate) {
      throw new Error('Vault already exists')
    }
    const now = new Date().toISOString()
    const vault: VaultRecord = {
      id: randomUUID(),
      name: input.name?.trim() || path.basename(repoPath),
      repoPath,
      createdAt: now,
      updatedAt: now
    }
    vaults.push(vault)
    await vaultStore.enqueueWrite(vaults)
    return vault
  }

  async update(input: UpdateVaultInput): Promise<VaultInfo> {
    if (!input?.id) {
      throw new Error('id is required')
    }
    const vaults = await vaultStore.read()
    const idx = vaults.findIndex(function (v) {
      return v.id === input.id
    })
    if (idx === -1) {
      throw new Error('Vault not found')
    }
    const current = vaults[idx]
    if (input.repoPath) {
      const repoPath = normalizeRepoPath(input.repoPath)
      await ensureDirectoryExists(repoPath)
      const duplicate = vaults.find(function (v) {
        return v.id !== input.id && normalizeRepoPath(v.repoPath) === repoPath
      })
      if (duplicate) {
        throw new Error('Another vault already uses this path')
      }
      current.repoPath = repoPath
    }
    if (typeof input.name === 'string') {
      const trimmed = input.name.trim()
      if (trimmed.length > 0) {
        current.name = trimmed
      }
    }
    current.updatedAt = new Date().toISOString()
    vaults[idx] = current
    await vaultStore.enqueueWrite(vaults)
    return current
  }

  async remove(opts: { id: string }): Promise<{ ok: boolean }> {
    if (!opts?.id) {
      throw new Error('id is required')
    }
    const vaults = await vaultStore.read()
    const filtered = vaults.filter(function (v) {
      return v.id !== opts.id
    })
    if (filtered.length === vaults.length) {
      throw new Error('Vault not found')
    }
    await vaultStore.enqueueWrite(filtered)
    return { ok: true }
  }

  async pickRepoPath(): Promise<{ path: string } | null> {
    const win = BrowserWindow.getFocusedWindow()
    const dialogOptions: Electron.OpenDialogOptions = {
      properties: ['openDirectory', 'createDirectory']
    }
    const dialogResult = win
      ? await dialog.showOpenDialog(win, dialogOptions)
      : await dialog.showOpenDialog(dialogOptions)
    if (dialogResult.canceled || !dialogResult.filePaths.length) {
      return null
    }
    return { path: normalizeRepoPath(dialogResult.filePaths[0]) }
  }
}
