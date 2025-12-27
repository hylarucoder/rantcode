import { generalSettingsSchema } from '../../shared/orpc/schemas'
import type { GeneralSettings } from '../../shared/orpc/schemas'
import { readGeneral, writeGeneral } from './store'

export function readGeneralSettings(): Promise<GeneralSettings> {
  return Promise.resolve(readGeneral())
}

export function writeGeneralSettings(settings: GeneralSettings): Promise<void> {
  writeGeneral(settings)
  return Promise.resolve()
}
