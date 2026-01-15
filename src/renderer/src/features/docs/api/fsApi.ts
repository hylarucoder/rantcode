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
