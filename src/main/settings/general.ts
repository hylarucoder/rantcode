import type { GeneralSettings } from '@shared/orpc/schemas'
import { readGeneral, writeGeneral } from './store'

export type { GeneralSettings }

// Re-export store functions with API-friendly names
export { readGeneral as readGeneralSettings, writeGeneral as writeGeneralSettings }
