/**
 * PARA directory detection utilities
 */

import type { ParaType, ParaStructure, ParaDirInfo } from '../types/para'

const NUMERIC_RULES: Array<[RegExp, ParaType]> = [
  [/^0*0-?inbox/, 'inbox'],
  [/^0*1-?project/, 'project'],
  [/^0*2-?area/, 'area'],
  [/^0*3-?resource/, 'resource'],
  [/^0*4-?archive/, 'archive'],
  [/^0*9-?daily/, 'daily']
]

const KEYWORD_RULES: Array<[RegExp, ParaType]> = [
  [/^inbox/, 'inbox'],
  [/^projects?/, 'project'],
  [/^areas?/, 'area'],
  [/^resources?/, 'resource'],
  [/^archives?/, 'archive'],
  [/^dail(y|ies)/, 'daily']
]

const PREFERRED_DIR_NAMES: Record<ParaType, string> = {
  inbox: '000-Inbox',
  project: '001-Project',
  area: '002-Area',
  resource: '003-Resource',
  archive: '004-Archive',
  daily: '009-Daily'
}

/**
 * Detect PARA type from directory name
 * Matches numeric prefixes first (000-Inbox, 001-Project), then falls back to keywords
 */
export function detectParaType(dirName: string): ParaType | null {
  const normalized = dirName.toLowerCase().trim()

  // Primary: Match numeric prefixes (000-, 001-, 002-, etc.)
  for (const [pattern, type] of NUMERIC_RULES) {
    if (pattern.test(normalized)) return type
  }

  // Secondary: Match keywords (with optional hyphens/spaces)
  for (const [pattern, type] of KEYWORD_RULES) {
    if (pattern.test(normalized)) return type
  }

  return null
}

/**
 * Get the expected directory name for a PARA type
 */
export function getParaDirName(type: ParaType): string {
  return PREFERRED_DIR_NAMES[type]
}

/**
 * Find a PARA directory in a list of directory names
 */
export function findParaDir(dirNames: string[], type: ParaType): string | null {
  // First try to find by exact PARA type detection
  for (const name of dirNames) {
    if (detectParaType(name) === type) {
      return name
    }
  }
  return null
}

/**
 * Build PARA structure from a list of directory names
 */
export function buildParaStructure(dirNames: string[]): ParaStructure {
  const types: ParaType[] = ['inbox', 'project', 'area', 'resource', 'archive', 'daily']

  const structure = types.reduce(
    (acc, type) => {
      const foundName = findParaDir(dirNames, type)
      acc[type] = foundName
        ? {
            path: foundName,
            name: foundName,
            type
          }
        : null
      return acc
    },
    {} as Record<ParaType, ParaDirInfo | null>
  )

  return structure as ParaStructure
}
