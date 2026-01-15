/**
 * Git Service Tests
 *
 * 测试 GitService 的 status 和 diff 解析逻辑
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'

// Use vi.hoisted to ensure mockExecFile is defined before vi.mock is hoisted
const mockExecFile = vi.hoisted(() => vi.fn())

vi.mock('node:child_process', () => ({
  execFile: mockExecFile
}))

// Mock vaults service
vi.mock('../vaults', () => ({
  getActiveVaultRoot: vi.fn().mockResolvedValue('/mock/vault/root')
}))

// Import after mocking
import { GitService } from '../git'

describe('GitService', () => {
  let gitService: GitService

  beforeEach(() => {
    gitService = new GitService()
    mockExecFile.mockReset()
  })

  // Helper to mock execFile responses
  type MockResponse = { pattern: string; response: string | Error }

  function mockGitCommand(responses: MockResponse[]) {
    mockExecFile.mockImplementation(
      (
        _cmd: unknown,
        args: unknown,
        _opts: unknown,
        callback: (err: Error | null, stdout: string, stderr: string) => void
      ) => {
        const argsStr = (args as string[]).join(' ')

        for (const { pattern, response } of responses) {
          if (argsStr.includes(pattern)) {
            if (response instanceof Error) {
              callback(response, '', response.message)
            } else {
              callback(null, response, '')
            }
            return
          }
        }

        // Default: empty response
        callback(null, '', '')
      }
    )
  }

  describe('status', () => {
    it('应正确解析分支名称', async () => {
      mockGitCommand([
        { pattern: 'branch --show-current', response: 'main\n' },
        { pattern: 'rev-list', response: new Error('no upstream') },
        { pattern: 'status --porcelain', response: '' }
      ])

      const result = await gitService.status()
      expect(result.branch).toBe('main')
    })

    it('应正确解析 ahead/behind 数量', async () => {
      mockGitCommand([
        { pattern: 'branch --show-current', response: 'feature\n' },
        { pattern: 'rev-list', response: '2\t5\n' },
        { pattern: 'status --porcelain', response: '' }
      ])

      const result = await gitService.status()
      expect(result.ahead).toBe(5)
      expect(result.behind).toBe(2)
    })

    it('应正确解析 modified 文件', async () => {
      mockGitCommand([
        { pattern: 'branch --show-current', response: 'main\n' },
        { pattern: 'rev-list', response: new Error('no upstream') },
        { pattern: 'status --porcelain', response: ' M src/index.ts\n' }
      ])

      const result = await gitService.status()
      expect(result.files).toHaveLength(1)
      expect(result.files[0].path).toBe('src/index.ts')
      expect(result.files[0].status).toBe('modified')
      expect(result.files[0].staged).toBe(false)
    })

    it('应正确解析 staged modified 文件', async () => {
      mockGitCommand([
        { pattern: 'branch --show-current', response: 'main\n' },
        { pattern: 'rev-list', response: new Error('no upstream') },
        { pattern: 'status --porcelain', response: 'M  src/index.ts\n' }
      ])

      const result = await gitService.status()
      expect(result.files).toHaveLength(1)
      expect(result.files[0].staged).toBe(true)
    })

    it('应正确解析 untracked 文件', async () => {
      mockGitCommand([
        { pattern: 'branch --show-current', response: 'main\n' },
        { pattern: 'rev-list', response: new Error('no upstream') },
        { pattern: 'status --porcelain', response: '?? new-file.txt\n' }
      ])

      const result = await gitService.status()
      expect(result.files).toHaveLength(1)
      expect(result.files[0].status).toBe('untracked')
      expect(result.files[0].staged).toBe(false)
    })

    it('应正确解析 added 文件', async () => {
      mockGitCommand([
        { pattern: 'branch --show-current', response: 'main\n' },
        { pattern: 'rev-list', response: new Error('no upstream') },
        { pattern: 'status --porcelain', response: 'A  new-file.ts\n' }
      ])

      const result = await gitService.status()
      expect(result.files).toHaveLength(1)
      expect(result.files[0].status).toBe('added')
      expect(result.files[0].staged).toBe(true)
    })

    it('应正确解析 deleted 文件', async () => {
      mockGitCommand([
        { pattern: 'branch --show-current', response: 'main\n' },
        { pattern: 'rev-list', response: new Error('no upstream') },
        { pattern: 'status --porcelain', response: 'D  removed.ts\n' }
      ])

      const result = await gitService.status()
      expect(result.files).toHaveLength(1)
      expect(result.files[0].status).toBe('deleted')
    })

    it('应正确解析 renamed 文件', async () => {
      mockGitCommand([
        { pattern: 'branch --show-current', response: 'main\n' },
        { pattern: 'rev-list', response: new Error('no upstream') },
        { pattern: 'status --porcelain', response: 'R  old.ts -> new.ts\n' }
      ])

      const result = await gitService.status()
      expect(result.files).toHaveLength(1)
      expect(result.files[0].path).toBe('new.ts')
      expect(result.files[0].status).toBe('renamed')
    })

    it('应正确解析多个文件状态', async () => {
      mockGitCommand([
        { pattern: 'branch --show-current', response: 'feature/test\n' },
        { pattern: 'rev-list', response: '0\t3\n' },
        {
          pattern: 'status --porcelain',
          response: `M  staged.ts
 M unstaged.ts
A  added.ts
?? untracked.txt
D  deleted.ts
`
        }
      ])

      const result = await gitService.status()
      expect(result.branch).toBe('feature/test')
      expect(result.ahead).toBe(3)
      expect(result.files).toHaveLength(5)

      const statusMap = new Map(result.files.map((f) => [f.path, f]))
      expect(statusMap.get('staged.ts')?.status).toBe('modified')
      expect(statusMap.get('staged.ts')?.staged).toBe(true)
      expect(statusMap.get('unstaged.ts')?.status).toBe('modified')
      expect(statusMap.get('unstaged.ts')?.staged).toBe(false)
      expect(statusMap.get('added.ts')?.status).toBe('added')
      expect(statusMap.get('untracked.txt')?.status).toBe('untracked')
      expect(statusMap.get('deleted.ts')?.status).toBe('deleted')
    })

    it('没有 upstream 时 ahead/behind 应为 undefined', async () => {
      mockGitCommand([
        { pattern: 'branch --show-current', response: 'main\n' },
        { pattern: 'rev-list', response: new Error('fatal: no upstream configured') },
        { pattern: 'status --porcelain', response: '' }
      ])

      const result = await gitService.status()
      expect(result.ahead).toBeUndefined()
      expect(result.behind).toBeUndefined()
    })
  })

  describe('diff', () => {
    it('应正确解析简单的 diff 输出', async () => {
      const diffOutput = `diff --git a/src/index.ts b/src/index.ts
index abc123..def456 100644
--- a/src/index.ts
+++ b/src/index.ts
@@ -1,3 +1,4 @@
 const x = 1
+const y = 2
 const z = 3
`
      mockGitCommand([{ pattern: 'diff', response: diffOutput }])

      const result = await gitService.diff()
      expect(result.files).toHaveLength(1)
      expect(result.files[0].path).toBe('src/index.ts')
      expect(result.files[0].additions).toBe(1)
      expect(result.files[0].deletions).toBe(0)
      expect(result.files[0].hunks).toHaveLength(1)
    })

    it('应正确解析 hunk 信息', async () => {
      const diffOutput = `diff --git a/test.ts b/test.ts
index 1234567..89abcde 100644
--- a/test.ts
+++ b/test.ts
@@ -10,6 +10,8 @@
 existing line
+new line 1
+new line 2
 another existing line
`
      mockGitCommand([{ pattern: 'diff', response: diffOutput }])

      const result = await gitService.diff()
      expect(result.files[0].hunks[0].oldStart).toBe(10)
      expect(result.files[0].hunks[0].oldLines).toBe(6)
      expect(result.files[0].hunks[0].newStart).toBe(10)
      expect(result.files[0].hunks[0].newLines).toBe(8)
    })

    it('应正确计算 additions 和 deletions', async () => {
      const diffOutput = `diff --git a/file.ts b/file.ts
index abc..def 100644
--- a/file.ts
+++ b/file.ts
@@ -1,5 +1,6 @@
 line 1
-removed line
+added line 1
+added line 2
 line 3
-another removed
 line 4
`
      mockGitCommand([{ pattern: 'diff', response: diffOutput }])

      const result = await gitService.diff()
      expect(result.files[0].additions).toBe(2)
      expect(result.files[0].deletions).toBe(2)
    })

    it('应正确解析多个文件的 diff', async () => {
      const diffOutput = `diff --git a/file1.ts b/file1.ts
index abc..def 100644
--- a/file1.ts
+++ b/file1.ts
@@ -1,2 +1,3 @@
 line
+new
diff --git a/file2.ts b/file2.ts
index 123..456 100644
--- a/file2.ts
+++ b/file2.ts
@@ -1,3 +1,2 @@
 line
-removed
`
      mockGitCommand([{ pattern: 'diff', response: diffOutput }])

      const result = await gitService.diff()
      expect(result.files).toHaveLength(2)
      expect(result.files[0].path).toBe('file1.ts')
      expect(result.files[0].additions).toBe(1)
      expect(result.files[1].path).toBe('file2.ts')
      expect(result.files[1].deletions).toBe(1)
    })

    it('应正确处理重命名文件的 diff', async () => {
      const diffOutput = `diff --git a/old-name.ts b/new-name.ts
similarity index 95%
rename from old-name.ts
rename to new-name.ts
index abc..def 100644
--- a/old-name.ts
+++ b/new-name.ts
@@ -1,2 +1,2 @@
-old content
+new content
`
      mockGitCommand([{ pattern: 'diff', response: diffOutput }])

      const result = await gitService.diff()
      expect(result.files[0].path).toBe('new-name.ts')
      expect(result.files[0].oldPath).toBe('old-name.ts')
    })

    it('应正确解析多个 hunks', async () => {
      const diffOutput = `diff --git a/large.ts b/large.ts
index abc..def 100644
--- a/large.ts
+++ b/large.ts
@@ -1,3 +1,4 @@
 line 1
+inserted at top
 line 2
 line 3
@@ -50,3 +51,4 @@
 line 50
+inserted at bottom
 line 51
`
      mockGitCommand([{ pattern: 'diff', response: diffOutput }])

      const result = await gitService.diff()
      expect(result.files[0].hunks).toHaveLength(2)
      expect(result.files[0].hunks[0].oldStart).toBe(1)
      expect(result.files[0].hunks[1].oldStart).toBe(50)
    })

    it('空 diff 应返回空数组', async () => {
      mockGitCommand([{ pattern: 'diff', response: '' }])

      const result = await gitService.diff()
      expect(result.files).toHaveLength(0)
    })

    it('应支持 staged 参数', async () => {
      mockGitCommand([{ pattern: 'diff --unified=3 --staged', response: '' }])

      // 验证 --staged 参数被传递
      await gitService.diff({ staged: true })
      expect(mockExecFile).toHaveBeenCalledWith(
        'git',
        expect.arrayContaining(['--staged']),
        expect.any(Object),
        expect.any(Function)
      )
    })

    it('应支持 path 参数', async () => {
      mockGitCommand([{ pattern: 'diff', response: '' }])

      await gitService.diff({ path: 'specific/file.ts' })
      expect(mockExecFile).toHaveBeenCalledWith(
        'git',
        expect.arrayContaining(['--', 'specific/file.ts']),
        expect.any(Object),
        expect.any(Function)
      )
    })
  })
})
