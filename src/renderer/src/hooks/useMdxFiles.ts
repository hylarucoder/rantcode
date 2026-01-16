/**
 * 从文件树中提取指定目录的 MDX 文件
 *
 * 用于 topic pool、thumbnail pool 等需要监听文件变化的场景
 */

import { useEffect, useMemo, useRef } from 'react'
import { useFsTreeQuery } from '@/features/docs/api/docsHooks'
import { FS_BASE_KEYS } from '@shared/constants'
import { isFsTreeNode, type FsTreeNode } from '@shared/orpc/schemas'
import type { FsBase } from '@shared/constants'

export interface UseMdxFilesOptions {
  /** 要查找的目录名，如 'topic', 'thumbnail', 'task' */
  dirName: string
  /** 项目 ID */
  vaultId: string | undefined
  /** 文件树深度，默认 2 */
  depth?: number
  /** 基础目录，默认 FS_BASE_KEYS.RANTNOTE */
  base?: FsBase
  /** 文件扩展名，默认 '.mdx' */
  fileExtension?: string
}

export interface UseMdxFilesResult {
  /** 文件路径列表 */
  files: string[]
  /** 稳定的文件列表 key，用于监听变化 */
  filesKey: string
  /** 当前文件列表的 ref（避免闭包陷阱） */
  filesRef: React.MutableRefObject<string[]>
  /** 是否正在加载 */
  isLoading: boolean
}

/**
 * 递归收集指定扩展名的文件
 */
function collectFiles(node: FsTreeNode, extension: string): string[] {
  const files: string[] = []

  if (!node.dir && node.name.endsWith(extension)) {
    files.push(node.path)
  } else if (node.dir && node.children) {
    for (const child of node.children) {
      if (isFsTreeNode(child)) {
        files.push(...collectFiles(child, extension))
      }
    }
  }

  return files
}

/**
 * 通过路径查找目录节点
 * 支持嵌套路径如 "002-Area/topic"
 */
function findDirByPath(root: FsTreeNode, path: string): FsTreeNode | null {
  const segments = path.split('/').filter(Boolean)
  let current: FsTreeNode = root

  for (const segment of segments) {
    if (!current.children) return null

    let found: FsTreeNode | null = null
    for (const child of current.children) {
      if (isFsTreeNode(child) && child.dir === true && child.name === segment) {
        found = child
        break
      }
    }

    if (!found) return null
    current = found
  }

  return current
}

/**
 * 从文件树中提取指定目录的文件
 *
 * @example
 * ```tsx
 * const { files, filesKey, filesRef, isLoading } = useMdxFiles({
 *   dirName: 'topic',
 *   vaultId,
 * })
 * ```
 */
export function useMdxFiles(options: UseMdxFilesOptions): UseMdxFilesResult {
  const {
    dirName,
    vaultId,
    depth = 2,
    base = FS_BASE_KEYS.RANTNOTE,
    fileExtension = '.mdx'
  } = options

  // 获取文件树
  const treeQuery = useFsTreeQuery({
    base,
    depth,
    enabled: !!vaultId
  })

  // 从目录树中提取文件
  const files = useMemo(() => {
    const root = treeQuery.data as FsTreeNode | null
    if (!root?.children) return []

    // 支持嵌套路径如 "002-Area/topic"
    const targetDir = findDirByPath(root, dirName)
    if (!targetDir?.children) return []

    return collectFiles(targetDir, fileExtension)
  }, [treeQuery.data, dirName, fileExtension])

  // 生成稳定的文件列表 key，避免引用抖动
  const filesKey = useMemo(() => {
    if (!vaultId) return ''
    return files.slice().sort().join('\n')
  }, [vaultId, files])

  // 使用 ref 保存最新值，避免闭包陷阱
  const filesRef = useRef<string[]>([])
  useEffect(() => {
    filesRef.current = files
  }, [files])

  return {
    files,
    filesKey,
    filesRef,
    isLoading: treeQuery.isLoading || !filesKey
  }
}
