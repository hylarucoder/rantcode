/**
 * 从文件树中提取指定目录的 MDX 文件
 *
 * 用于 topic pool、thumbnail pool 等需要监听文件变化的场景
 */

import { useEffect, useMemo, useRef } from 'react'
import { useFsTreeQuery } from '@/features/docs/api/hooks'
import { FS_BASE_KEYS } from '@shared/constants'
import type { FsBase, FsTreeNode } from '@/shared/orpc/schemas'

export interface UseMdxFilesOptions {
  /** 要查找的目录名，如 'topic', 'thumbnail', 'task' */
  dirName: string
  /** 项目 ID */
  projectId: string | undefined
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
 * 类型守卫：检查是否为 FsTreeNode
 */
function isFsTreeNode(node: unknown): node is FsTreeNode {
  return (
    typeof node === 'object' &&
    node !== null &&
    'path' in node &&
    'name' in node &&
    'dir' in node
  )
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
 * 从文件树中提取指定目录的文件
 *
 * @example
 * ```tsx
 * const { files, filesKey, filesRef, isLoading } = useMdxFiles({
 *   dirName: 'topic',
 *   projectId,
 * })
 * ```
 */
export function useMdxFiles(options: UseMdxFilesOptions): UseMdxFilesResult {
  const {
    dirName,
    projectId,
    depth = 2,
    base = FS_BASE_KEYS.RANTNOTE,
    fileExtension = '.mdx'
  } = options

  // 获取文件树
  const treeQuery = useFsTreeQuery({
    base,
    depth,
    vaultId: projectId,  // Fix: useFsTreeQuery expects vaultId, not projectId
    enabled: !!projectId
  })

  // 从目录树中提取文件
  const files = useMemo(() => {
    const root = treeQuery.data as FsTreeNode | null
    if (!root?.children) return []

    const targetDir = root.children.find((child): child is FsTreeNode => {
      return child.dir === true && (child.name === dirName || child.path?.endsWith(`/${dirName}`))
    })
    if (!targetDir?.children) return []

    return collectFiles(targetDir, fileExtension)
  }, [treeQuery.data, dirName, fileExtension])

  // 生成稳定的文件列表 key，避免引用抖动
  const filesKey = useMemo(() => {
    if (!projectId) return ''
    return files.slice().sort().join('\n')
  }, [projectId, files])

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
