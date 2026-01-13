/**
 * File System Mocks
 *
 * 用于测试文件系统操作的 mock
 */

import { vi } from 'vitest'

export interface MockFile {
  content: string
  isDirectory?: boolean
  children?: string[]
}

export type MockFileSystem = Map<string, MockFile>

/**
 * 创建一个内存文件系统 mock
 */
export function createFsMock(initialFiles: Record<string, string> = {}) {
  const files: MockFileSystem = new Map()

  // Initialize with provided files
  for (const [path, content] of Object.entries(initialFiles)) {
    files.set(path, { content })
  }

  return {
    readFile: vi.fn((path: string) => {
      const file = files.get(path)
      if (file && !file.isDirectory) {
        return Promise.resolve(file.content)
      }
      return Promise.reject(new Error(`ENOENT: no such file or directory, open '${path}'`))
    }),

    writeFile: vi.fn((path: string, content: string) => {
      files.set(path, { content })
      return Promise.resolve()
    }),

    readdir: vi.fn((path: string) => {
      const dir = files.get(path)
      if (dir?.isDirectory && dir.children) {
        return Promise.resolve(dir.children)
      }
      // Return files that are in this directory
      const children: string[] = []
      for (const [filePath] of files) {
        if (filePath.startsWith(path + '/') && !filePath.slice(path.length + 1).includes('/')) {
          children.push(filePath.slice(path.length + 1))
        }
      }
      return Promise.resolve(children)
    }),

    stat: vi.fn((path: string) => {
      const file = files.get(path)
      if (file) {
        return Promise.resolve({
          isFile: () => !file.isDirectory,
          isDirectory: () => !!file.isDirectory,
          size: file.content?.length ?? 0,
          mtime: new Date()
        })
      }
      return Promise.reject(new Error(`ENOENT: no such file or directory, stat '${path}'`))
    }),

    exists: vi.fn((path: string) => {
      return Promise.resolve(files.has(path))
    }),

    mkdir: vi.fn((path: string) => {
      files.set(path, { content: '', isDirectory: true, children: [] })
      return Promise.resolve()
    }),

    rm: vi.fn((path: string) => {
      files.delete(path)
      return Promise.resolve()
    }),

    // Test helpers
    _files: files,
    _setFile: (path: string, content: string) => {
      files.set(path, { content })
    },
    _setDir: (path: string, children: string[] = []) => {
      files.set(path, { content: '', isDirectory: true, children })
    },
    _clear: () => {
      files.clear()
    }
  }
}

/**
 * 创建带有常见项目结构的文件系统 mock
 */
export function createProjectFsMock() {
  return createFsMock({
    '/project/package.json': JSON.stringify({ name: 'test-project', version: '1.0.0' }),
    '/project/README.md': '# Test Project',
    '/project/src/index.ts': 'export const main = () => {}',
    '/project/docs/guide.md': '# Guide\n\nThis is a guide.'
  })
}
