/**
 * PARA directory detection utilities
 */

import type { ParaType, ParaStructure, ParaDirInfo } from '../types/para'

/**
 * Detect PARA type from directory name
 * Matches numeric prefixes first (000-Inbox, 001-Project), then falls back to keywords
 */
export function detectParaType(dirName: string): ParaType | null {
  const normalized = dirName.toLowerCase().trim()

  // Primary: Match numeric prefixes (000-, 001-, 002-, etc.)
  if (/^0*0-?inbox/.test(normalized)) return 'inbox'
  if (/^0*1-?project/.test(normalized)) return 'project'
  if (/^0*2-?area/.test(normalized)) return 'area'
  if (/^0*3-?resource/.test(normalized)) return 'resource'
  if (/^0*4-?archive/.test(normalized)) return 'archive'
  if (/^0*9-?daily/.test(normalized)) return 'daily'

  // Secondary: Match keywords (with optional hyphens/spaces)
  if (normalized.startsWith('inbox')) return 'inbox'
  if (normalized.startsWith('project') || normalized.startsWith('projects')) return 'project'
  if (normalized.startsWith('area') || normalized.startsWith('areas')) return 'area'
  if (normalized.startsWith('resource') || normalized.startsWith('resources')) return 'resource'
  if (normalized.startsWith('archive') || normalized.startsWith('archives')) return 'archive'
  if (/^dail(y|ies)/.test(normalized)) return 'daily'

  return null
}

/**
 * Get the expected directory name for a PARA type
 */
export function getParaDirName(type: ParaType): string {
  const names: Record<ParaType, string[]> = {
    inbox: ['000-Inbox', '0-Inbox', 'Inbox'],
    project: ['001-Project', '1-Project', 'Project', 'Projects'],
    area: ['002-Area', '2-Area', 'Area', 'Areas'],
    resource: ['003-Resource', '3-Resource', 'Resource', 'Resources'],
    archive: ['004-Archive', '4-Archive', 'Archive', 'Archives'],
    daily: ['009-Daily', '9-Daily', 'Daily', 'Journal']
  }
  return names[type][0] // Return the preferred name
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
