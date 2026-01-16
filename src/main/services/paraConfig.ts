/**
 * PARA Configuration Service
 *
 * Manages PARA directory configuration for each vault.
 * Configuration is stored in {vaultRoot}/.rantnote/para.json
 */

import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { getActiveBaseDir, getActiveVaultRoot } from './vaults'
import { vaultContextManager } from './vaultContext'
import { loggerService } from './logger'
import { FS_BASE_KEYS } from '@shared/constants'
import {
  paraConfigSchema,
  DEFAULT_PARA_DIRS,
  type ParaConfig,
  type ParaType
} from '@shared/orpc/schemas/para'

const CONFIG_FILE = 'para.json'

// Detection rules for PARA directories
const NUMERIC_RULES: Array<[RegExp, ParaType]> = [
  [/^0*0-?inbox/i, 'inbox'],
  [/^0*1-?project/i, 'project'],
  [/^0*2-?area/i, 'area'],
  [/^0*3-?resource/i, 'resource'],
  [/^0*4-?archive/i, 'archive'],
  [/^0*9-?daily/i, 'daily']
]

const KEYWORD_RULES: Array<[RegExp, ParaType]> = [
  [/^inbox$/i, 'inbox'],
  [/^projects?$/i, 'project'],
  [/^areas?$/i, 'area'],
  [/^resources?$/i, 'resource'],
  [/^archives?$/i, 'archive'],
  [/^dail(y|ies)$/i, 'daily']
]

export class ParaConfigService {
  private log = loggerService.child('para-config')
  private cache = new Map<string, ParaConfig>()

  /**
   * Detect PARA type from directory name
   */
  detectParaType(dirName: string): ParaType | null {
    const normalized = dirName.toLowerCase().trim()

    // Primary: Match numeric prefixes (000-, 001-, 002-, etc.)
    for (const [pattern, type] of NUMERIC_RULES) {
      if (pattern.test(normalized)) return type
    }

    // Secondary: Match keywords
    for (const [pattern, type] of KEYWORD_RULES) {
      if (pattern.test(normalized)) return type
    }

    return null
  }

  /**
   * Detect PARA directories in a vault
   */
  async detect(): Promise<{
    detected: Partial<ParaConfig>
    directories: string[]
  }> {
    const vaultId = vaultContextManager.getActiveVaultOrThrow()
    const vaultRoot = await getActiveVaultRoot()
    const entries = await fs.readdir(vaultRoot, { withFileTypes: true })
    const directories = entries.filter((e) => e.isDirectory()).map((e) => e.name)

    const detected: Partial<ParaConfig> = {}

    for (const dir of directories) {
      const type = this.detectParaType(dir)
      if (type && !detected[type]) {
        detected[type] = dir
      }
    }

    this.log.debug('Detected PARA directories', { vaultId, detected })

    return { detected, directories }
  }

  /**
   * Get PARA configuration for a vault
   * Returns detected config merged with saved config
   */
  async getConfig(): Promise<ParaConfig> {
    const vaultId = vaultContextManager.getActiveVaultOrThrow()

    // Check cache first
    if (this.cache.has(vaultId)) {
      return this.cache.get(vaultId)!
    }

    const baseDir = await getActiveBaseDir(FS_BASE_KEYS.RANTNOTE)
    const configPath = path.join(baseDir, CONFIG_FILE)

    let savedConfig: Partial<ParaConfig> = {}

    try {
      const content = await fs.readFile(configPath, 'utf8')
      const parsed = JSON.parse(content) as unknown
      savedConfig = paraConfigSchema.partial().parse(parsed)
    } catch {
      // Config doesn't exist yet, will use defaults/detected
    }

    // Detect directories if no saved config
    const { detected } = await this.detect()

    // Merge: saved > detected > defaults
    const config: ParaConfig = {
      inbox: savedConfig.inbox || detected.inbox || DEFAULT_PARA_DIRS.inbox,
      project: savedConfig.project || detected.project || DEFAULT_PARA_DIRS.project,
      area: savedConfig.area || detected.area || DEFAULT_PARA_DIRS.area,
      resource: savedConfig.resource || detected.resource || DEFAULT_PARA_DIRS.resource,
      archive: savedConfig.archive || detected.archive || DEFAULT_PARA_DIRS.archive,
      daily: savedConfig.daily || detected.daily || DEFAULT_PARA_DIRS.daily
    }

    // Cache the result
    this.cache.set(vaultId, config)

    return config
  }

  /**
   * Update PARA configuration for a vault
   */
  async updateConfig(updates: Partial<ParaConfig>): Promise<ParaConfig> {
    const vaultId = vaultContextManager.getActiveVaultOrThrow()
    const current = await this.getConfig()
    const updated = { ...current, ...updates }

    const baseDir = await getActiveBaseDir(FS_BASE_KEYS.RANTNOTE)
    const configPath = path.join(baseDir, CONFIG_FILE)

    await fs.writeFile(configPath, JSON.stringify(updated, null, 2), 'utf8')

    // Update cache
    this.cache.set(vaultId, updated)

    this.log.info('Updated PARA config', { vaultId, updates })

    return updated
  }

  /**
   * Get a specific PARA directory path
   */
  async getPath(type: ParaType): Promise<string> {
    const config = await this.getConfig()
    return config[type]
  }

  /**
   * Clear cache for a vault (call when vault changes)
   */
  clearCache(vaultId?: string): void {
    if (vaultId) {
      this.cache.delete(vaultId)
    } else {
      this.cache.clear()
    }
  }
}

// Singleton instance
export const paraConfigService = new ParaConfigService()
