import { orpc } from '@/lib/orpcQuery'
import type { FsBase } from '@shared/constants'

export type { FsBase }

export async function fetchFsTree(opts: { base?: FsBase; depth?: number; vaultId?: string }) {
  const params = { base: opts.base, depth: opts.depth, vaultId: opts.vaultId }
  console.log('[DOCPANEL-API] 调用 fs.tree:', { 前端传入: opts, 后端参数: params })
  const result = (await (
    orpc.fs.tree as {
      call: (o: { base?: FsBase; depth?: number; vaultId?: string }) => Promise<unknown>
    }
  ).call(params)) as unknown
  console.log('[DOCPANEL-API] fs.tree 返回:', { result })
  return result
}

export async function fetchFile(opts: { base?: FsBase; path: string; vaultId?: string }) {
  console.log('[DOCPANEL-API] 调用 fs.read:', { input: opts })
  const result = (await (
    orpc.fs.read as {
      call: (o: {
        base?: FsBase
        path: string
        vaultId?: string
      }) => Promise<{ path: string; content: string }>
    }
  ).call({ base: opts.base, path: opts.path, vaultId: opts.vaultId })) as { path: string; content: string }
  console.log('[DOCPANEL-API] fs.read 返回:', {
    path: result.path,
    contentLength: result.content?.length
  })
  return result
}
