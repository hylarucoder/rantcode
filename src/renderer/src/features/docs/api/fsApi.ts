import { orpc } from '@/lib/orpcQuery'
import type { FsBase } from '@shared/constants'

export type { FsBase }

export async function fetchFsTree(opts: { base?: FsBase; depth?: number }) {
  const params = { base: opts.base, depth: opts.depth }
  console.log('[DOCPANEL-API] 调用 fs.tree:', { 前端传入: opts, 后端参数: params })
  const result = (await (
    orpc.fs.tree as {
      call: (o: { base?: FsBase; depth?: number }) => Promise<unknown>
    }
  ).call(params)) as unknown
  console.log('[DOCPANEL-API] fs.tree 返回:', { result })
  return result
}

export async function fetchFile(opts: { base?: FsBase; path: string }) {
  console.log('[DOCPANEL-API] 调用 fs.read:', { input: opts })
  const result = (await (
    orpc.fs.read as {
      call: (o: { base?: FsBase; path: string }) => Promise<{ path: string; content: string }>
    }
  ).call({ base: opts.base, path: opts.path })) as { path: string; content: string }
  console.log('[DOCPANEL-API] fs.read 返回:', {
    path: result.path,
    contentLength: result.content?.length
  })
  return result
}

export async function saveFile(opts: { base?: FsBase; path: string; content: string }) {
  console.log('[DOCPANEL-API] 调用 fs.write:', {
    path: opts.path,
    contentLength: opts.content.length
  })
  const result = (await (
    orpc.fs.write as {
      call: (o: { base?: FsBase; path: string; content: string }) => Promise<{ ok: boolean }>
    }
  ).call({ base: opts.base, path: opts.path, content: opts.content })) as { ok: boolean }
  console.log('[DOCPANEL-API] fs.write 返回:', result)
  return result
}

export async function createFile(opts: { base?: FsBase; path: string; isDir?: boolean }) {
  console.log('[DOCPANEL-API] 调用 fs.create:', opts)
  const result = (await (
    orpc.fs.create as {
      call: (o: { base?: FsBase; path: string; isDir?: boolean }) => Promise<{ ok: boolean }>
    }
  ).call({ base: opts.base, path: opts.path, isDir: opts.isDir })) as { ok: boolean }
  console.log('[DOCPANEL-API] fs.create 返回:', result)
  return result
}

export async function renameFile(opts: { base?: FsBase; oldPath: string; newPath: string }) {
  console.log('[DOCPANEL-API] 调用 fs.rename:', opts)
  const result = (await (
    orpc.fs.rename as {
      call: (o: { base?: FsBase; oldPath: string; newPath: string }) => Promise<{ ok: boolean }>
    }
  ).call({ base: opts.base, oldPath: opts.oldPath, newPath: opts.newPath })) as { ok: boolean }
  console.log('[DOCPANEL-API] fs.rename 返回:', result)
  return result
}

export async function removeFile(opts: { base?: FsBase; path: string }) {
  console.log('[DOCPANEL-API] 调用 fs.remove:', opts)
  const result = (await (
    orpc.fs.remove as {
      call: (o: { base?: FsBase; path: string }) => Promise<{ ok: boolean }>
    }
  ).call({ base: opts.base, path: opts.path })) as { ok: boolean }
  console.log('[DOCPANEL-API] fs.remove 返回:', result)
  return result
}

export async function removeDir(opts: { base?: FsBase; path: string }) {
  console.log('[DOCPANEL-API] 调用 fs.removeDir:', opts)
  const result = (await (
    orpc.fs.removeDir as {
      call: (o: { base?: FsBase; path: string }) => Promise<{ ok: boolean }>
    }
  ).call({ base: opts.base, path: opts.path })) as { ok: boolean }
  console.log('[DOCPANEL-API] fs.removeDir 返回:', result)
  return result
}

export async function moveFile(opts: { base?: FsBase; from: string; toDir: string }) {
  console.log('[DOCPANEL-API] 调用 fs.move:', opts)
  const result = (await (
    orpc.fs.move as {
      call: (o: {
        base?: FsBase
        from: string
        toDir: string
      }) => Promise<{ ok: boolean; newPath: string }>
    }
  ).call({ base: opts.base, from: opts.from, toDir: opts.toDir })) as {
    ok: boolean
    newPath: string
  }
  console.log('[DOCPANEL-API] fs.move 返回:', result)
  return result
}
