import { useQuery } from '@tanstack/react-query'
import { orpc } from '@/lib/orpcQuery'
import type { FsBase } from './fs'

export function useFsTreeQuery(opts: {
  base?: FsBase
  depth?: number
  enabled?: boolean
}) {
  const { enabled = true, ...rest } = opts || {}
  const options = orpc.fs.tree.queryOptions({ input: rest })
  return useQuery({ ...options, enabled })
}

export function useFsFileQuery(opts: {
  base?: FsBase
  path: string
  enabled?: boolean
}) {
  const { enabled = true, ...rest } = opts || {}
  const options = orpc.fs.read.queryOptions({ input: rest })
  return useQuery({ ...options, enabled })
}
