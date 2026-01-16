/**
 * Test Vault Fixture
 *
 * 创建真实临时目录的最小测试 vault，用于集成测试
 */

import { mkdtemp, mkdir, writeFile, rm } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'

export interface TestVaultOptions {
  /** 自定义 vault 名称前缀 */
  prefix?: string
  /** 是否创建 PARA 目录结构 */
  withPara?: boolean
  /** 是否创建示例项目和任务 */
  withProject?: boolean
  /** 是否创建 .rantnote 配置目录 */
  withConfig?: boolean
}

export interface TestVault {
  /** vault 根目录路径 */
  path: string
  /** 清理函数，删除整个临时目录 */
  cleanup: () => Promise<void>
  /** 在 vault 中写入文件 */
  writeFile: (relativePath: string, content: string) => Promise<string>
  /** 获取文件完整路径 */
  resolve: (...paths: string[]) => string
}

/**
 * 创建一个真实的临时测试 vault
 *
 * @example
 * ```ts
 * const vault = await createTestVault({ withPara: true, withProject: true })
 * // vault.path = '/tmp/test-vault-xxxxx'
 * // 使用 vault 进行测试...
 * await vault.cleanup()
 * ```
 */
export async function createTestVault(options: TestVaultOptions = {}): Promise<TestVault> {
  const {
    prefix = 'test-vault-',
    withPara = false,
    withProject = false,
    withConfig = false
  } = options

  // 创建临时目录
  const vaultPath = await mkdtemp(join(tmpdir(), prefix))

  const vault: TestVault = {
    path: vaultPath,
    cleanup: async () => {
      await rm(vaultPath, { recursive: true, force: true })
    },
    writeFile: async (relativePath: string, content: string) => {
      const fullPath = join(vaultPath, relativePath)
      const dir = join(fullPath, '..')
      await mkdir(dir, { recursive: true })
      await writeFile(fullPath, content, 'utf-8')
      return fullPath
    },
    resolve: (...paths: string[]) => join(vaultPath, ...paths)
  }

  // 创建基础结构
  if (withConfig) {
    await mkdir(join(vaultPath, '.rantnote'), { recursive: true })
    await writeFile(
      join(vaultPath, '.rantnote', 'para.json'),
      JSON.stringify(
        {
          inbox: '000-Inbox',
          project: '001-Project',
          area: '002-Area',
          resource: '003-Resource',
          archive: '004-Archive',
          daily: '009-Daily'
        },
        null,
        2
      )
    )
  }

  if (withPara) {
    const paraDirs = [
      '000-Inbox',
      '001-Project',
      '002-Area',
      '003-Resource',
      '004-Archive',
      '009-Daily'
    ]
    for (const dir of paraDirs) {
      await mkdir(join(vaultPath, dir), { recursive: true })
    }
  }

  if (withProject) {
    // 创建示例项目
    await mkdir(join(vaultPath, '001-Project', 'P101-测试项目', 'task'), { recursive: true })

    // 项目元数据
    await writeFile(
      join(vaultPath, '001-Project', 'P101-测试项目', 'project.md'),
      `---
name: 测试项目
status: active
priority: P1
owner: test-user
startDate: "2025-01-01"
dueDate: "2025-02-01"
tags: ["test", "demo"]
---

# 测试项目

这是一个测试项目。
`
    )

    // 示例任务
    await writeFile(
      join(vaultPath, '001-Project', 'P101-测试项目', 'task', '001-待办任务.md'),
      `---
title: 待办任务
status: todo
priority: P1
owner: test-user
createdAt: "2025-01-10"
---

# 待办任务

这是一个待办任务。

- [ ] 子任务 1
- [ ] 子任务 2
`
    )

    await writeFile(
      join(vaultPath, '001-Project', 'P101-测试项目', 'task', '002-进行中任务.md'),
      `---
title: 进行中任务
status: doing
priority: P0
owner: test-user
createdAt: "2025-01-08"
updatedAt: "2025-01-12"
---

# 进行中任务

正在处理的任务。
`
    )

    await writeFile(
      join(vaultPath, '001-Project', 'P101-测试项目', 'task', '003-已完成任务.md'),
      `---
title: 已完成任务
status: done
priority: P2
owner: test-user
createdAt: "2025-01-05"
updatedAt: "2025-01-11"
---

# 已完成任务

已经完成的任务。
`
    )
  }

  return vault
}

// ============ 预定义的文件内容模板 ============

export const SAMPLE_FILES = {
  /** 普通笔记 */
  note: (title: string = '测试笔记') => `---
title: ${title}
created: "2025-01-15"
tags: ["note"]
---

# ${title}

这是笔记内容。
`,

  /** 任务文件 */
  task: (
    title: string,
    status: 'backlog' | 'todo' | 'doing' | 'in-review' | 'done' | 'canceled' = 'todo',
    priority: 'P0' | 'P1' | 'P2' = 'P1'
  ) => `---
title: ${title}
status: ${status}
priority: ${priority}
owner: test-user
createdAt: "2025-01-15"
---

# ${title}

任务描述内容。
`,

  /** 项目元数据 */
  project: (name: string, status: 'active' | 'paused' | 'completed' | 'archived' = 'active') => `---
name: ${name}
status: ${status}
priority: P1
owner: test-user
startDate: "2025-01-01"
---

# ${name}

项目说明。
`,

  /** 空文件 */
  empty: '',

  /** 无 frontmatter 的 markdown */
  plainMarkdown: (title: string = '普通文档') => `# ${title}

这是没有 frontmatter 的普通 markdown 文件。

## 二级标题

一些内容。
`,

  /** 带 wikilink 的笔记 */
  noteWithLinks: (title: string = '带链接的笔记') => `---
title: ${title}
---

# ${title}

这里引用了 [[其他笔记]] 和 [[001-Project/P101-测试项目/project|测试项目]]。

也可以有外部链接 [Google](https://google.com)。
`,

  /** 日记 */
  daily: (date: string = '2025-01-15') => `---
date: "${date}"
type: daily
---

# ${date}

## 今日待办

- [ ] 任务 1
- [ ] 任务 2

## 笔记

今天的笔记内容。
`
} as const

/**
 * 快速创建带完整示例数据的测试 vault
 */
export async function createFullTestVault(): Promise<TestVault> {
  const vault = await createTestVault({
    withPara: true,
    withProject: true,
    withConfig: true
  })

  // 添加 inbox 笔记
  await vault.writeFile('000-Inbox/快速笔记.md', SAMPLE_FILES.note('快速笔记'))
  await vault.writeFile('000-Inbox/带链接笔记.md', SAMPLE_FILES.noteWithLinks())

  // 添加日记
  await vault.writeFile('009-Daily/2025-01-15.md', SAMPLE_FILES.daily('2025-01-15'))
  await vault.writeFile('009-Daily/2025-01-14.md', SAMPLE_FILES.daily('2025-01-14'))

  // 添加资源区笔记
  await vault.writeFile('003-Resource/参考文档.md', SAMPLE_FILES.plainMarkdown('参考文档'))

  return vault
}
