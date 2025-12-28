import { orpc } from '@/lib/orpcQuery'
import type { FsBase } from '@shared/constants'

export type { FsBase }

export async function fetchFsTree(opts: { base?: FsBase; depth?: number; vaultId?: string }) {
  // Map vaultId to projectId for backend API compatibility
  const { vaultId, ...rest } = opts
  return (await (
    orpc.fs.tree as {
      call: (o: { base?: FsBase; depth?: number; projectId?: string }) => Promise<unknown>
    }
  ).call({ ...rest, projectId: vaultId })) as unknown
}

export async function fetchFile(opts: { base?: FsBase; path: string; vaultId?: string }) {
  // Map vaultId to projectId for backend API compatibility
  const { vaultId, ...rest } = opts
  return (await (
    orpc.fs.read as {
      call: (o: {
        base?: FsBase
        path: string
        projectId?: string
      }) => Promise<{ path: string; content: string }>
    }
  ).call({ ...rest, projectId: vaultId })) as { path: string; content: string }
}
