/**
 * Shared file tree utilities for PARA scanning
 * Extracted to avoid duplication across hooks
 */

import type { FsTreeNode } from '@/types'

/**
 * Recursively collect all markdown files from a tree node
 */
export function collectMarkdownFiles(
  node: FsTreeNode,
  depth = 0,
  maxDepth = 5
): Array<{ path: string; name: string }> {
  const files: Array<{ path: string; name: string }> = []

  if (!node.children || depth > maxDepth) return files

  for (const child of node.children) {
    if (!child) continue

    if (child.dir && child.children) {
      files.push(...collectMarkdownFiles(child, depth + 1, maxDepth))
    } else if (child.name?.endsWith('.md') && child.name.toLowerCase() !== 'readme.md') {
      files.push({
        path: child.path,
        name: child.name
      })
    }
  }

  return files
}

/**
 * Find a node in the tree by path
 */
export function findNodeByPath(tree: FsTreeNode, path: string): FsTreeNode | null {
  if (tree.path === path) return tree

  if (!tree.children) return null

  for (const child of tree.children) {
    if (!child) continue

    if (child.path === path) return child

    if (child.dir && child.children) {
      const found = findNodeByPath(child, path)
      if (found) return found
    }
  }

  return null
}
