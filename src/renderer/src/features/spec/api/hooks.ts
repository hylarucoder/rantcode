import { useQuery } from '@tanstack/react-query'
import { orpc } from '@/lib/orpcQuery'
import type { FsBase } from './fs'

export function useFsTreeQuery(opts: {
  base?: FsBase
  depth?: number
  vaultId?: string
  enabled?: boolean
}) {
  const { enabled = true, vaultId, ...rest } = opts || {}
  // Map vaultId to projectId for backend API compatibility
  const input = { ...rest, projectId: vaultId }
  const options = orpc.fs.tree.queryOptions({ input })
  return useQuery({ ...options, enabled })
}

export function useFsFileQuery(opts: {
  base?: FsBase
  path: string
  vaultId?: string
  enabled?: boolean
}) {
  const { enabled = true, vaultId, ...rest } = opts || {}
  // Map vaultId to projectId for backend API compatibility
  const input = { ...rest, projectId: vaultId }
  const options = orpc.fs.read.queryOptions({ input })
  return useQuery({ ...options, enabled })
}
