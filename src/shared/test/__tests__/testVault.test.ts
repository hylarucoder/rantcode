import { readFile, stat } from 'fs/promises'
import { join } from 'path'
import { afterEach, describe, expect, it } from 'vitest'
import { createFullTestVault, createTestVault, SAMPLE_FILES, type TestVault } from '../testVault'

describe('createTestVault', () => {
  let vault: TestVault

  afterEach(async () => {
    if (vault) {
      await vault.cleanup()
    }
  })

  it('创建空的临时目录', async () => {
    vault = await createTestVault()

    expect(vault.path).toMatch(/test-vault-/)
    const stats = await stat(vault.path)
    expect(stats.isDirectory()).toBe(true)
  })

  it('创建带 PARA 结构的 vault', async () => {
    vault = await createTestVault({ withPara: true })

    const paraDirs = [
      '000-Inbox',
      '001-Project',
      '002-Area',
      '003-Resource',
      '004-Archive',
      '009-Daily'
    ]
    for (const dir of paraDirs) {
      const stats = await stat(join(vault.path, dir))
      expect(stats.isDirectory()).toBe(true)
    }
  })

  it('创建带配置的 vault', async () => {
    vault = await createTestVault({ withConfig: true })

    const configPath = join(vault.path, '.rantnote', 'para.json')
    const content = await readFile(configPath, 'utf-8')
    const config = JSON.parse(content)

    expect(config).toEqual({
      inbox: '000-Inbox',
      project: '001-Project',
      area: '002-Area',
      resource: '003-Resource',
      archive: '004-Archive',
      daily: '009-Daily'
    })
  })

  it('创建带项目和任务的 vault', async () => {
    vault = await createTestVault({ withProject: true, withPara: true })

    // 检查项目文件
    const projectPath = join(vault.path, '001-Project', 'P101-测试项目', 'project.md')
    const projectContent = await readFile(projectPath, 'utf-8')
    expect(projectContent).toContain('name: 测试项目')
    expect(projectContent).toContain('status: active')

    // 检查任务文件
    const taskPath = join(vault.path, '001-Project', 'P101-测试项目', 'task', '001-待办任务.md')
    const taskContent = await readFile(taskPath, 'utf-8')
    expect(taskContent).toContain('status: todo')
    expect(taskContent).toContain('priority: P1')
  })

  it('writeFile 可以创建嵌套目录', async () => {
    vault = await createTestVault()

    const filePath = await vault.writeFile(
      'deep/nested/path/note.md',
      SAMPLE_FILES.note('Deep Note')
    )

    expect(filePath).toBe(join(vault.path, 'deep/nested/path/note.md'))
    const content = await readFile(filePath, 'utf-8')
    expect(content).toContain('title: Deep Note')
  })

  it('resolve 返回正确路径', async () => {
    vault = await createTestVault()

    expect(vault.resolve('foo', 'bar.md')).toBe(join(vault.path, 'foo', 'bar.md'))
  })

  it('cleanup 删除整个目录', async () => {
    vault = await createTestVault({ withPara: true })
    const vaultPath = vault.path

    await vault.cleanup()

    await expect(stat(vaultPath)).rejects.toThrow('ENOENT')
    // 防止 afterEach 再次调用 cleanup
    vault = undefined as unknown as TestVault
  })
})

describe('createFullTestVault', () => {
  let vault: TestVault

  afterEach(async () => {
    if (vault) {
      await vault.cleanup()
    }
  })

  it('创建完整的测试 vault', async () => {
    vault = await createFullTestVault()

    // 检查 PARA 结构
    await stat(join(vault.path, '000-Inbox'))
    await stat(join(vault.path, '001-Project'))

    // 检查配置
    await stat(join(vault.path, '.rantnote', 'para.json'))

    // 检查 inbox 笔记
    const inboxNote = await readFile(join(vault.path, '000-Inbox', '快速笔记.md'), 'utf-8')
    expect(inboxNote).toContain('title: 快速笔记')

    // 检查日记
    const daily = await readFile(join(vault.path, '009-Daily', '2025-01-15.md'), 'utf-8')
    expect(daily).toContain('type: daily')
  })
})

describe('SAMPLE_FILES', () => {
  it('生成正确的任务文件', () => {
    const task = SAMPLE_FILES.task('测试任务', 'doing', 'P0')

    expect(task).toContain('title: 测试任务')
    expect(task).toContain('status: doing')
    expect(task).toContain('priority: P0')
  })

  it('生成正确的项目文件', () => {
    const project = SAMPLE_FILES.project('新项目', 'paused')

    expect(project).toContain('name: 新项目')
    expect(project).toContain('status: paused')
  })

  it('生成带 wikilink 的笔记', () => {
    const note = SAMPLE_FILES.noteWithLinks()

    expect(note).toContain('[[其他笔记]]')
    expect(note).toContain('[[001-Project/P101-测试项目/project|测试项目]]')
  })
})
