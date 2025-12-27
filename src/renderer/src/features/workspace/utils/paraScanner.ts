/**
 * PARA directory scanner utilities
 * Scans PARA directories and extracts frontmatter from markdown files
 */

import type { FsTreeNode } from '@/types'
import type { ParaType, ParaStructure } from '../types/para'
import { detectParaType, buildParaStructure } from './paraDetector'

/** Result of scanning a PARA directory */
export interface ParaScanResult {
  type: ParaType
  dirPath: string
  files: Array<{
    path: string
    name: string
    frontmatter: Record<string, unknown>
  }>
}

/** Scan options */
export interface ScanOptions {
  depth?: number
  includeFiles?: boolean
  parseFrontmatter?: boolean
}

/**
 * Scan a specific PARA directory and extract frontmatter
 */
export async function scanParaDirectory(
  projectId: string,
  paraType: ParaType,
  tree: FsTreeNode | null
): Promise<ParaScanResult | null> {
  if (!tree?.children) return null

  // Find the PARA directory
  const paraDir = tree.children.find(
    (child) => child?.dir && detectParaType(child.name) === paraType
  )

  if (!paraDir) return null

  // Collect all markdown files
  const files: Array<{ path: string; name: string; frontmatter: Record<string, unknown> }> = []

  function collectFiles(node: FsTreeNode, depth = 0) {
    if (!node.children) return

    for (const child of node.children) {
      if (!child) continue

      if (child.dir && depth < 5) {
        collectFiles(child, depth + 1)
      } else if (child.name?.endsWith('.md') && child.name.toLowerCase() !== 'readme.md') {
        files.push({
          path: child.path,
          name: child.name,
          frontmatter: {} // Will be populated by fetchFile calls
        })
      }
    }
  }

  collectFiles(paraDir)

  return {
    type: paraType,
    dirPath: paraDir.path || '',
    files
  }
}

/**
 * Get PARA structure from file tree
 */
export function getParaStructure(tree: FsTreeNode | null): ParaStructure {
  if (!tree?.children) {
    return {
      inbox: null,
      project: null,
      area: null,
      resource: null,
      archive: null,
      daily: null
    }
  }

  const dirNames = tree.children.filter((child) => child?.dir).map((child) => child.name || '')

  return buildParaStructure(dirNames)
}

/**
 * Check if a date is within the current week
 */
export function isThisWeek(dateString?: string): boolean {
  if (!dateString) return false

  const date = new Date(dateString)
  const now = new Date()
  const startOfWeek = new Date(now)
  startOfWeek.setDate(now.getDate() - now.getDay()) // Start of week (Sunday)
  startOfWeek.setHours(0, 0, 0, 0)

  return date >= startOfWeek
}

/**
 * Parse status from frontmatter with defaults
 */
export function parseStatus(status: unknown): string {
  if (typeof status === 'string') return status
  return ''
}

/**
 * Parse priority from frontmatter with defaults
 */
export function parsePriority(priority: unknown): 'high' | 'medium' | 'low' {
  if (priority === 'high' || priority === 'medium' || priority === 'low') {
    return priority
  }
  return 'medium'
}
