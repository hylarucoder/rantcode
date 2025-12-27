/**
 * Icon mappings for PARA directory types
 */

import { Inbox, FolderKanban, FolderCog, Library, Archive, Calendar, Folder } from 'lucide-react'
import type { ParaType } from '../types/para'
import type { LucideIcon } from 'lucide-react'

/** Icon mapping for PARA types */
export const PARA_ICONS: Record<ParaType, LucideIcon> = {
  inbox: Inbox,
  project: FolderKanban,
  area: FolderCog,
  resource: Library,
  archive: Archive,
  daily: Calendar
}

/** Default icon for non-PARA directories */
export const DEFAULT_DIR_ICON: LucideIcon = Folder

/**
 * Get icon component for a PARA type
 */
export function getParaIcon(type: ParaType | null): LucideIcon {
  if (!type) return DEFAULT_DIR_ICON
  return PARA_ICONS[type] ?? DEFAULT_DIR_ICON
}
