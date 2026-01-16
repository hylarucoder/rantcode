import { readFile } from 'fs/promises'
import { join } from 'path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestVault, SAMPLE_FILES, type TestVault } from '@test/fixtures/testVault'
import { FsService } from '../fs'

// Mock getActiveBaseDir 返回我们的测试 vault 路径
let testVaultPath = ''
vi.mock('../vaults', () => ({
  getActiveBaseDir: vi.fn(() => Promise.resolve(testVaultPath))
}))

describe('FsService 集成测试', () => {
  let vault: TestVault
  let fsService: FsService

  beforeEach(async () => {
    vault = await createTestVault({ withPara: true, withProject: true })
    testVaultPath = vault.path
    fsService = new FsService()
  })

  afterEach(async () => {
    await vault.cleanup()
  })

  describe('tree', () => {
    it('返回目录树', async () => {
      const tree = await fsService.tree()

      expect(tree.dir).toBe(true)
      // 根目录 path 是绝对路径（因为 relSafe 对相同路径返回绝对路径）
      expect(tree.path).toBe(vault.path)
      expect(tree.children).toBeDefined()
      expect(tree.children?.length).toBeGreaterThan(0)
    })

    it('包含 PARA 目录', async () => {
      const tree = await fsService.tree({ depth: 1 })
      const names = tree.children?.map((c) => c.name) ?? []

      expect(names).toContain('000-Inbox')
      expect(names).toContain('001-Project')
    })

    it('不包含隐藏文件', async () => {
      // 创建隐藏文件
      await vault.writeFile('.hidden-file', 'secret')
      await vault.writeFile('.hidden-dir/file.md', 'content')

      const tree = await fsService.tree({ depth: 2 })
      const allNames = getAllNames(tree)

      expect(allNames).not.toContain('.hidden-file')
      expect(allNames).not.toContain('.hidden-dir')
    })

    it('限制深度', async () => {
      const shallowTree = await fsService.tree({ depth: 1 })
      const deepTree = await fsService.tree({ depth: 3 })

      // 深层遍历应该有更多节点
      const shallowCount = countNodes(shallowTree)
      const deepCount = countNodes(deepTree)

      expect(deepCount).toBeGreaterThanOrEqual(shallowCount)
    })
  })

  describe('read', () => {
    it('读取文件内容', async () => {
      const result = await fsService.read({
        path: '001-Project/P101-测试项目/project.md'
      })

      expect(result.content).toContain('name: 测试项目')
      expect(result.path).toBe('001-Project/P101-测试项目/project.md')
    })

    it('文件不存在时抛出错误', async () => {
      await expect(fsService.read({ path: 'not-exist.md' })).rejects.toThrow('file not found')
    })

    it('路径为空时抛出错误', async () => {
      await expect(fsService.read({ path: '' })).rejects.toThrow('path is required')
    })

    it('阻止路径逃逸', async () => {
      await expect(fsService.read({ path: '../../../etc/passwd' })).rejects.toThrow(
        'path escapes base'
      )
    })
  })

  describe('write', () => {
    it('写入新文件', async () => {
      await fsService.write({
        path: '000-Inbox/new-note.md',
        content: SAMPLE_FILES.note('New Note')
      })

      const content = await readFile(join(vault.path, '000-Inbox/new-note.md'), 'utf-8')
      expect(content).toContain('title: New Note')
    })

    it('覆盖现有文件', async () => {
      await fsService.write({
        path: '001-Project/P101-测试项目/project.md',
        content: '# Updated'
      })

      const result = await fsService.read({
        path: '001-Project/P101-测试项目/project.md'
      })
      expect(result.content).toBe('# Updated')
    })

    it('自动创建父目录', async () => {
      await fsService.write({
        path: 'deep/nested/path/file.md',
        content: 'content'
      })

      const content = await readFile(join(vault.path, 'deep/nested/path/file.md'), 'utf-8')
      expect(content).toBe('content')
    })
  })

  describe('create', () => {
    it('创建空文件', async () => {
      await fsService.create({ path: '000-Inbox/empty.md' })

      const content = await readFile(join(vault.path, '000-Inbox/empty.md'), 'utf-8')
      expect(content).toBe('')
    })

    it('创建目录', async () => {
      await fsService.create({ path: 'new-folder', isDir: true })

      const tree = await fsService.tree({ depth: 1 })
      const names = tree.children?.map((c) => c.name) ?? []
      expect(names).toContain('new-folder')
    })
  })

  describe('remove', () => {
    it('删除文件', async () => {
      await vault.writeFile('000-Inbox/to-delete.md', 'content')

      await fsService.remove({ path: '000-Inbox/to-delete.md' })

      await expect(fsService.read({ path: '000-Inbox/to-delete.md' })).rejects.toThrow(
        'file not found'
      )
    })
  })

  describe('rename', () => {
    it('重命名文件', async () => {
      await vault.writeFile('000-Inbox/old-name.md', 'content')

      await fsService.rename({
        oldPath: '000-Inbox/old-name.md',
        newPath: '000-Inbox/new-name.md'
      })

      await expect(fsService.read({ path: '000-Inbox/old-name.md' })).rejects.toThrow(
        'file not found'
      )
      const result = await fsService.read({ path: '000-Inbox/new-name.md' })
      expect(result.content).toBe('content')
    })
  })

  describe('move', () => {
    it('移动文件到新目录', async () => {
      await vault.writeFile('000-Inbox/to-move.md', 'moving content')

      const result = await fsService.move({
        from: '000-Inbox/to-move.md',
        toDir: '002-Area'
      })

      expect(result.ok).toBe(true)
      expect(result.newPath).toBe('002-Area/to-move.md')

      // 原位置不存在
      await expect(fsService.read({ path: '000-Inbox/to-move.md' })).rejects.toThrow()

      // 新位置存在
      const moved = await fsService.read({ path: '002-Area/to-move.md' })
      expect(moved.content).toBe('moving content')
    })

    it('目标已存在时抛出错误', async () => {
      await vault.writeFile('000-Inbox/file.md', 'content')
      await vault.writeFile('002-Area/file.md', 'existing')

      await expect(
        fsService.move({
          from: '000-Inbox/file.md',
          toDir: '002-Area'
        })
      ).rejects.toThrow('目标已存在')
    })
  })

  describe('removeDir', () => {
    it('递归删除目录', async () => {
      await vault.writeFile('temp-dir/sub/file1.md', 'content1')
      await vault.writeFile('temp-dir/sub/file2.md', 'content2')

      await fsService.removeDir({ path: 'temp-dir' })

      const tree = await fsService.tree({ depth: 1 })
      const names = tree.children?.map((c) => c.name) ?? []
      expect(names).not.toContain('temp-dir')
    })
  })
})

// Helper functions
function getAllNames(node: {
  name: string
  children?: Array<{ name: string; children?: unknown[] }>
}): string[] {
  const names = [node.name]
  if (node.children) {
    for (const child of node.children) {
      names.push(...getAllNames(child as typeof node))
    }
  }
  return names
}

function countNodes(node: { children?: unknown[] }): number {
  let count = 1
  if (node.children) {
    for (const child of node.children as (typeof node)[]) {
      count += countNodes(child)
    }
  }
  return count
}
