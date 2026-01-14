# Task 存储结构迁移计划

## 目标

将 Task 从全局 `.rantnote/task/` 目录迁移到每个 Project 内部的 `task/` 目录。

## 当前结构

```
/Notes/
├── .rantnote/
│   └── task/                    # 所有 task 都在这里（扁平结构）
│       ├── electron-rpc-unit-tests.md
│       ├── calendar-sync-exploration.md
│       └── ...
├── 001-Project/
│   ├── P101-Kallaway拆解计划/
│   ├── P102-对标账号内容分析/
│   └── ...
```

## 目标结构

```
/Notes/
├── 001-Project/
│   ├── P101-Kallaway拆解计划/
│   │   ├── task/                # 项目内部的 task 目录
│   │   │   ├── some-task.md
│   │   │   └── another-task.md
│   │   ├── index.md
│   │   └── ...其他项目文件
│   ├── P102-对标账号内容分析/
│   │   └── task/
│   └── ...
```

## 需求确认

- [x] 每个 Project 内部有 task 目录
- [x] 通过路径自动推断 task 所属 project
- [x] 创建新 task 时用户在 UI 中选择所属 project
- [x] 需要写迁移脚本处理现有 task
- [x] Kanban 显示全局看板（汇总所有 project 的 task）

---

## 实现步骤

### Phase 1: 数据层改动

#### 1.1 扩展 Task Schema

**文件**: `src/shared/schemas/task.ts`

```diff
export const TaskSchema = z.object({
  id: z.string(),
  title: z.string(),
  status: TaskStatusSchema,
  priority: TaskPrioritySchema.optional(),
  owner: z.string().optional(),
  filePath: z.string(),
+ /** Project path this task belongs to (e.g., "001-Project/P101-xxx") */
+ projectPath: z.string().optional(),
+ /** Project display name (e.g., "P101-Kallaway拆解计划") */
+ projectName: z.string().optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional()
})
```

#### 1.2 创建 useProjectTasks Hook

**文件**: 新建 `src/renderer/src/hooks/useProjectTasks.ts`

功能：

- 遍历 PARA project 目录下的所有 project 文件夹
- 查找每个 project 下的 `task/` 子目录
- 汇总所有 task 文件，附带 projectPath 和 projectName

```typescript
/**
 * Hook for scanning tasks from all project directories
 *
 * Scans {projectDir}/*/ task /*.md and aggregates all tasks
 * with project metadata attached.
 */

import { useMemo } from 'react'
import type { FsTreeNode } from '@/types'
import { useParaTreeQuery } from './useParaTreeQuery'

interface ProjectTaskFile {
  name: string
  path: string
  projectPath: string
  projectName: string
}

interface UseProjectTasksOptions {
  vaultId?: string
  enabled?: boolean
}

interface UseProjectTasksResult {
  taskFiles: ProjectTaskFile[]
  projectFolders: { path: string; name: string }[]
  isLoading: boolean
  error: Error | null
}

export function useProjectTasks(options: UseProjectTasksOptions = {}): UseProjectTasksResult {
  const { vaultId: vaultIdOverride, enabled = true } = options

  const { vaultId, tree, paraStructure, isLoading, error } = useParaTreeQuery({
    vaultIdOverride,
    depth: 4 // Need extra depth to see task/*.md files
  })

  const result = useMemo(() => {
    if (!tree || !paraStructure?.project) {
      return { taskFiles: [], projectFolders: [] }
    }

    const projectDir = findNodeByPath(tree, paraStructure.project.path)
    if (!projectDir?.children) {
      return { taskFiles: [], projectFolders: [] }
    }

    const taskFiles: ProjectTaskFile[] = []
    const projectFolders: { path: string; name: string }[] = []

    // Iterate through each project folder
    for (const projectNode of projectDir.children) {
      if (!projectNode?.dir) continue

      projectFolders.push({
        path: projectNode.path,
        name: projectNode.name
      })

      // Find task subdirectory
      const taskDir = projectNode.children?.find((child) => child?.dir && child.name === 'task')
      if (!taskDir?.children) continue

      // Collect task files
      for (const taskFile of taskDir.children) {
        if (!taskFile || taskFile.dir) continue
        if (!taskFile.name.endsWith('.md')) continue
        if (taskFile.name.toLowerCase() === 'readme.md') continue

        taskFiles.push({
          name: taskFile.name,
          path: taskFile.path,
          projectPath: projectNode.path,
          projectName: projectNode.name
        })
      }
    }

    return { taskFiles, projectFolders }
  }, [tree, paraStructure])

  return {
    ...result,
    isLoading,
    error
  }
}

function findNodeByPath(tree: FsTreeNode, targetPath: string): FsTreeNode | null {
  if (tree.path === targetPath) return tree
  if (!tree.children) return null

  for (const child of tree.children) {
    if (!child) continue
    const found = findNodeByPath(child, targetPath)
    if (found) return found
  }
  return null
}
```

#### 1.3 修改 useKanbanTasks Hook

**文件**: `src/renderer/src/hooks/useKanbanTasks.ts`

主要改动：

1. 使用 `useProjectTasks` 代替直接扫描 `.rantnote/task/`
2. `fetchFile` 的 `base` 从 `FS_BASE_KEYS.RANTNOTE` 改为 `FS_BASE_KEYS.VAULT_ROOT`
3. 解析 task 时附加 `projectPath` 和 `projectName`

```diff
- // 获取 .rantnote/task 目录树
- const taskTreeQuery = useFsTreeQuery({
-   base: FS_BASE_KEYS.RANTNOTE,
-   depth: 2,
-   enabled: !!vaultId
- })
+ // 从所有 project 目录获取 task 文件
+ const { taskFiles, projectFolders, isLoading: tasksLoading } = useProjectTasks({
+   vaultId,
+   enabled: !!vaultId
+ })

// 在 fetchFile 调用中:
- base: FS_BASE_KEYS.RANTNOTE,
+ base: FS_BASE_KEYS.VAULT_ROOT,

// 解析 task 时添加 project 信息:
const task: Task = {
  id: file.path,
  title: fm?.title || titleFromFilename(file.name),
  status: isTaskStatus(fm?.status) ? fm.status : 'backlog',
  priority: isTaskPriority(fm?.priority) ? fm.priority : undefined,
  owner: typeof fm?.owner === 'string' ? fm.owner : undefined,
  filePath: file.path,
+ projectPath: file.projectPath,
+ projectName: file.projectName
}
```

---

### Phase 2: UI 改动

#### 2.1 修改 KanbanPanel.tsx

**文件**: `src/renderer/src/features/vault-kanban/components/KanbanPanel.tsx`

```diff
<DocDrawer
  isOpen={drawerOpen}
  onClose={() => setDrawerOpen(false)}
  filePath={selectedTask?.filePath}
  title={selectedTask?.title}
  vaultId={vaultId}
- base={FS_BASE_KEYS.RANTNOTE}
+ base={FS_BASE_KEYS.VAULT_ROOT}
  inset={{ top: 40 }}
/>
```

#### 2.2 添加 Project 选择组件

**文件**: 新建或修改创建 task 对话框

需要在新建 task 对话框中增加 "所属 Project" 下拉选择：

```typescript
interface NewTaskDialogProps {
  // ...existing props
  projectFolders: { path: string; name: string }[]
  onCreateTask: (params: {
    prompt: string
    status: TaskStatus
    priority: TaskPriority
    owner: string
    projectPath: string // 新增
  }) => void
}
```

#### 2.3 修改 AI Prompt

**文件**: `src/shared/prompts.ts`

```diff
function createTaskPrompt(params: {
  status: string
  priority: string
  owner?: string
  prompt: string
+ projectPath: string
}): string {
- return `请帮我在 .rantnote/task/ 目录下创建一个任务文档。
+ return `请帮我在 ${params.projectPath}/task/ 目录下创建一个任务文档。

## 要求

- 1. **只操作文档**：只在 .rantnote/ 目录下创建或修改 Markdown 文件，**禁止修改任何代码文件**
+ 1. **只操作文档**：只在指定的 project task 目录下创建 Markdown 文件，**禁止修改任何代码文件**
...
```

---

### Phase 3: 迁移脚本

**文件**: 新建 `scripts/migrate-tasks.ts` 或作为应用内功能

```typescript
/**
 * Migration script to move tasks from .rantnote/task/ to project directories
 *
 * Usage: pnpm tsx scripts/migrate-tasks.ts
 */

import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import * as readline from 'node:readline'

const VAULT_PATH = '/Users/lucasay/Workspace/PKM/Notes'
const OLD_TASK_DIR = path.join(VAULT_PATH, '.rantnote/task')
const PROJECT_DIR = path.join(VAULT_PATH, '001-Project')

async function main() {
  // 1. 读取所有现有 task
  const taskFiles = await fs.readdir(OLD_TASK_DIR)
  const mdFiles = taskFiles.filter((f) => f.endsWith('.md'))

  console.log(`Found ${mdFiles.length} task files to migrate`)

  // 2. 读取所有 project
  const projects = await fs.readdir(PROJECT_DIR)
  const projectDirs = projects.filter(async (p) => {
    const stat = await fs.stat(path.join(PROJECT_DIR, p))
    return stat.isDirectory()
  })

  console.log('Available projects:')
  projectDirs.forEach((p, i) => console.log(`  ${i + 1}. ${p}`))

  // 3. 让用户选择默认 project 或逐个分配
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  })

  const defaultProject = await new Promise<string>((resolve) => {
    rl.question('Enter default project number (or 0 to assign individually): ', (answer) => {
      resolve(answer)
    })
  })

  // 4. 移动文件
  for (const taskFile of mdFiles) {
    const sourcePath = path.join(OLD_TASK_DIR, taskFile)
    let targetProject = projectDirs[parseInt(defaultProject) - 1]

    if (!targetProject) {
      // 逐个分配
      targetProject = await new Promise<string>((resolve) => {
        rl.question(`Assign "${taskFile}" to project: `, (answer) => {
          resolve(projectDirs[parseInt(answer) - 1])
        })
      })
    }

    const targetDir = path.join(PROJECT_DIR, targetProject, 'task')
    await fs.mkdir(targetDir, { recursive: true })

    const targetPath = path.join(targetDir, taskFile)
    await fs.rename(sourcePath, targetPath)
    console.log(`Moved: ${taskFile} -> ${targetProject}/task/`)
  }

  rl.close()
  console.log('Migration complete!')
}

main().catch(console.error)
```

---

## 影响范围总结

| 文件                                                                | 改动类型          | 优先级 |
| ------------------------------------------------------------------- | ----------------- | ------ |
| `src/shared/schemas/task.ts`                                        | 扩展 schema       | High   |
| `src/renderer/src/hooks/useProjectTasks.ts`                         | **新建**          | High   |
| `src/renderer/src/hooks/useKanbanTasks.ts`                          | 重写扫描逻辑      | High   |
| `src/shared/prompts.ts`                                             | 修改 AI prompt    | High   |
| `src/renderer/src/features/vault-kanban/components/KanbanPanel.tsx` | 修改 base 参数    | Medium |
| 创建 task 对话框                                                    | 添加 project 选择 | High   |
| `src/renderer/src/hooks/index.ts`                                   | 导出新 hook       | Low    |
| `scripts/migrate-tasks.ts`                                          | **新建**          | Medium |

---

## 测试验证

1. [ ] 新的 task 扫描能正确遍历所有 project 的 task 目录
2. [ ] Kanban 能正确显示所有 project 的 task
3. [ ] 创建新 task 时能选择目标 project
4. [ ] Task 文件正确创建在选中 project 的 task/ 目录下
5. [ ] 迁移脚本能正确移动现有 task
6. [ ] 打开 task 预览/编辑功能正常

---

## 回滚方案

如果出现问题：

1. 保留 `.rantnote/task/` 目录（迁移脚本不删除）
2. 可以通过 git 恢复代码改动
3. 手动将 task 文件移回 `.rantnote/task/`
