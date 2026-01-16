import { useQuery } from '@tanstack/react-query'
import { orpc } from '@/lib/orpcQuery'
import type { FsBase } from './fsApi'

export function useFsTreeQuery(opts: {
  base?: FsBase
  depth?: number
  enabled?: boolean
  vaultId?: string
}) {
  const { enabled = true, ...rest } = opts || {}
  const options = orpc.fs.tree.queryOptions({ input: rest })
  return useQuery({ ...options, enabled })
}

export function useFsFileQuery(opts: {
  base?: FsBase
  path: string
  enabled?: boolean
  vaultId?: string
}) {
  const { enabled = true, ...rest } = opts || {}
  const options = orpc.fs.read.queryOptions({ input: rest })
  return useQuery({ ...options, enabled })
}
