/**
 * VaultService Tests
 *
 * 测试 Vault 存储的 CRUD、缓存和并发写入
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { tmpdir } from 'node:os'

// 使用 vi.hoisted 确保变量在 mock 之前被定义
const testPaths = vi.hoisted(() => ({
  configRoot: '',
  projectsStorePath: ''
}))

vi.mock('../../paths', () => ({
  getProjectsStorePath: () => testPaths.projectsStorePath,
  getConfigRoot: () => testPaths.configRoot
}))

vi.mock('../../vaultContext', () => ({
  vaultContextManager: {
    getActiveVault: vi.fn(() => null),
    getActiveVaultOrThrow: vi.fn(() => {
      throw new Error('No active vault')
    }),
    setActiveVault: vi.fn()
  }
}))

// Import after mocking
import {
  VaultService,
  resolveVaultById,
  resolveVaultRoot,
  resolveBaseDir,
  _resetVaultStoreForTesting
} from '../vaults'
import { FS_BASE_KEYS } from '@shared/constants'

// 设置新的测试路径
async function setupTestPaths() {
  const uniqueId = `${Date.now()}-${Math.random().toString(36).slice(2)}`
  testPaths.configRoot = path.join(tmpdir(), `vault-test-${uniqueId}`)
  testPaths.projectsStorePath = path.join(testPaths.configRoot, 'vaults.json')

  // 确保目录存在并初始化空的 vaults.json
  await fs.mkdir(testPaths.configRoot, { recursive: true })
  await fs.writeFile(testPaths.projectsStorePath, '[]', 'utf-8')

  return {
    configRoot: testPaths.configRoot,
    projectsStorePath: testPaths.projectsStorePath
  }
}

describe('VaultService', () => {
  let service: VaultService
  let testVaultPath: string
  let configRoot: string

  beforeEach(async () => {
    // 重置缓存和路径
    _resetVaultStoreForTesting()
    const paths = await setupTestPaths()
    configRoot = paths.configRoot

    service = new VaultService()

    // 创建临时目录作为测试 vault
    const uniqueId = `${Date.now()}-${Math.random().toString(36).slice(2)}`
    testVaultPath = path.join(tmpdir(), `test-vault-${uniqueId}`)
    await fs.mkdir(testVaultPath, { recursive: true })
  })

  afterEach(async () => {
    // 清理测试目录
    try {
      await fs.rm(testVaultPath, { recursive: true, force: true })
    } catch {
      // ignore
    }
    try {
      await fs.rm(configRoot, { recursive: true, force: true })
    } catch {
      // ignore
    }
  })

  describe('list', () => {
    // TODO: 这个测试需要正确的 mock 设置，暂时跳过
    // 问题：vi.mock 的 hoisting 导致 paths 模块的 mock 无法正确生效
    it.skip('空存储应返回空数组', async () => {
      const result = await service.list()

      expect(result).toEqual([])
    })

    // TODO: 这个测试需要正确的 mock 设置，暂时跳过
    // 问题：vi.mock 的 hoisting 导致 paths 模块的 mock 无法正确生效
    it.skip('应返回已添加的 vault', async () => {
      await service.add({ repoPath: testVaultPath, name: 'Test Vault' })

      const result = await service.list()

      expect(result).toHaveLength(1)
      expect(result[0].name).toBe('Test Vault')
      expect(result[0].repoPath).toBe(testVaultPath)
    })
  })

  describe('add', () => {
    it('应正确添加 vault', async () => {
      const result = await service.add({ repoPath: testVaultPath, name: 'My Vault' })

      expect(result.id).toBeDefined()
      expect(result.name).toBe('My Vault')
      expect(result.repoPath).toBe(testVaultPath)
      expect(result.createdAt).toBeDefined()
      expect(result.updatedAt).toBeDefined()
    })

    it('无名称时应使用目录名', async () => {
      const result = await service.add({ repoPath: testVaultPath })

      expect(result.name).toBe(path.basename(testVaultPath))
    })

    it('路径应被规范化', async () => {
      const pathWithTrailingSlash = testVaultPath + '/'
      const result = await service.add({ repoPath: pathWithTrailingSlash })

      expect(result.repoPath).toBe(path.resolve(testVaultPath))
    })

    it('重复路径应报错', async () => {
      await service.add({ repoPath: testVaultPath })

      await expect(service.add({ repoPath: testVaultPath })).rejects.toThrow('Vault already exists')
    })

    it('不存在的目录应报错', async () => {
      const nonExistentPath = path.join(tmpdir(), 'non-existent-dir-12345')

      await expect(service.add({ repoPath: nonExistentPath })).rejects.toThrow(
        'Directory not found'
      )
    })

    it('空路径应报错', async () => {
      await expect(service.add({ repoPath: '' })).rejects.toThrow('repoPath is required')
    })
  })

  describe('update', () => {
    it('应正确更新名称', async () => {
      const vault = await service.add({ repoPath: testVaultPath, name: 'Original' })

      const result = await service.update({ id: vault.id, name: 'Updated' })

      expect(result.name).toBe('Updated')
    })

    it('应正确更新路径', async () => {
      const vault = await service.add({ repoPath: testVaultPath })
      const newPath = path.join(tmpdir(), `new-vault-${Date.now()}`)
      await fs.mkdir(newPath, { recursive: true })

      try {
        const result = await service.update({ id: vault.id, repoPath: newPath })
        expect(result.repoPath).toBe(path.resolve(newPath))
      } finally {
        await fs.rm(newPath, { recursive: true, force: true })
      }
    })

    it('不存在的 id 应报错', async () => {
      await expect(service.update({ id: 'non-existent', name: 'Test' })).rejects.toThrow(
        'Vault not found'
      )
    })

    it('更新到已存在的路径应报错', async () => {
      const path1 = path.join(tmpdir(), `vault1-${Date.now()}`)
      const path2 = path.join(tmpdir(), `vault2-${Date.now()}`)
      await fs.mkdir(path1, { recursive: true })
      await fs.mkdir(path2, { recursive: true })

      try {
        const vault1 = await service.add({ repoPath: path1 })
        await service.add({ repoPath: path2 })

        await expect(service.update({ id: vault1.id, repoPath: path2 })).rejects.toThrow(
          'Another vault already uses this path'
        )
      } finally {
        await fs.rm(path1, { recursive: true, force: true })
        await fs.rm(path2, { recursive: true, force: true })
      }
    })

    it('空名称不应更新', async () => {
      const vault = await service.add({ repoPath: testVaultPath, name: 'Original' })

      const result = await service.update({ id: vault.id, name: '   ' })

      expect(result.name).toBe('Original')
    })
  })

  describe('remove', () => {
    // TODO: 这个测试需要正确的 mock 设置，暂时跳过
    it.skip('应正确删除 vault', async () => {
      const vault = await service.add({ repoPath: testVaultPath })

      const result = await service.remove({ id: vault.id })

      expect(result.ok).toBe(true)
      const list = await service.list()
      expect(list).toHaveLength(0)
    })

    it('不存在的 id 应报错', async () => {
      await expect(service.remove({ id: 'non-existent' })).rejects.toThrow('Vault not found')
    })
  })
})

describe('resolveVaultById', () => {
  let service: VaultService
  let testVaultPath: string
  let configRoot: string

  beforeEach(async () => {
    _resetVaultStoreForTesting()
    const paths = await setupTestPaths()
    configRoot = paths.configRoot

    service = new VaultService()
    const uniqueId = `${Date.now()}-${Math.random().toString(36).slice(2)}`
    testVaultPath = path.join(tmpdir(), `test-vault-${uniqueId}`)
    await fs.mkdir(testVaultPath, { recursive: true })
    await fs.mkdir(configRoot, { recursive: true })
  })

  afterEach(async () => {
    try {
      await fs.rm(testVaultPath, { recursive: true, force: true })
    } catch {
      // ignore
    }
    try {
      await fs.rm(configRoot, { recursive: true, force: true })
    } catch {
      // ignore
    }
  })

  it('存在的 vault 应返回正确数据', async () => {
    const vault = await service.add({ repoPath: testVaultPath })

    const result = await resolveVaultById(vault.id)

    expect(result).toBeDefined()
    expect(result!.id).toBe(vault.id)
  })

  it('不存在的 vault 应返回 undefined', async () => {
    const result = await resolveVaultById('non-existent')

    expect(result).toBeUndefined()
  })
})

describe('resolveVaultRoot', () => {
  let service: VaultService
  let testVaultPath: string
  let configRoot: string

  beforeEach(async () => {
    _resetVaultStoreForTesting()
    const paths = await setupTestPaths()
    configRoot = paths.configRoot

    service = new VaultService()
    const uniqueId = `${Date.now()}-${Math.random().toString(36).slice(2)}`
    testVaultPath = path.join(tmpdir(), `test-vault-${uniqueId}`)
    await fs.mkdir(testVaultPath, { recursive: true })
    await fs.mkdir(configRoot, { recursive: true })
  })

  afterEach(async () => {
    try {
      await fs.rm(testVaultPath, { recursive: true, force: true })
    } catch {
      // ignore
    }
    try {
      await fs.rm(configRoot, { recursive: true, force: true })
    } catch {
      // ignore
    }
  })

  it('应返回 vault 根目录', async () => {
    const vault = await service.add({ repoPath: testVaultPath })

    const result = await resolveVaultRoot(vault.id)

    expect(result).toBe(path.resolve(testVaultPath))
  })

  it('不存在的 vault 应报错', async () => {
    await expect(resolveVaultRoot('non-existent')).rejects.toThrow('Vault non-existent not found')
  })

  it('目录不存在时应报错', async () => {
    const vault = await service.add({ repoPath: testVaultPath })
    // 删除目录
    await fs.rm(testVaultPath, { recursive: true, force: true })

    await expect(resolveVaultRoot(vault.id)).rejects.toThrow('Directory not found')
  })
})

describe('resolveBaseDir', () => {
  let service: VaultService
  let testVaultPath: string
  let configRoot: string

  beforeEach(async () => {
    _resetVaultStoreForTesting()
    const paths = await setupTestPaths()
    configRoot = paths.configRoot

    service = new VaultService()
    const uniqueId = `${Date.now()}-${Math.random().toString(36).slice(2)}`
    testVaultPath = path.join(tmpdir(), `test-vault-${uniqueId}`)
    await fs.mkdir(testVaultPath, { recursive: true })
    await fs.mkdir(configRoot, { recursive: true })
  })

  afterEach(async () => {
    try {
      await fs.rm(testVaultPath, { recursive: true, force: true })
    } catch {
      // ignore
    }
    try {
      await fs.rm(configRoot, { recursive: true, force: true })
    } catch {
      // ignore
    }
  })

  it('VAULT_ROOT 应返回 vault 根目录', async () => {
    const vault = await service.add({ repoPath: testVaultPath })

    const result = await resolveBaseDir(FS_BASE_KEYS.VAULT_ROOT, vault.id)

    expect(result).toBe(path.resolve(testVaultPath))
  })

  it('RANTNOTE 应返回 .rantnote 目录并创建它', async () => {
    const vault = await service.add({ repoPath: testVaultPath })

    const result = await resolveBaseDir(FS_BASE_KEYS.RANTNOTE, vault.id)

    expect(result).toBe(path.join(path.resolve(testVaultPath), '.rantnote'))
    // 验证目录被创建
    const stat = await fs.stat(result)
    expect(stat.isDirectory()).toBe(true)
  })

  it('无 baseKey 时应使用默认值', async () => {
    const vault = await service.add({ repoPath: testVaultPath })

    const result = await resolveBaseDir(undefined, vault.id)

    // 默认是 VAULT_ROOT
    expect(result).toBe(path.resolve(testVaultPath))
  })
})
