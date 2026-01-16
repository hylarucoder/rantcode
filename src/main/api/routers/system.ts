import { os } from '@orpc/server'
import { z } from 'zod'

import { healthResponseSchema } from '@shared/orpc/schemas'

import { SystemService } from '../../services/system'
import { withErrorHandler } from '../context'

const system = new SystemService()

export const systemRouter = os.router({
  health: os
    .output(healthResponseSchema)
    .handler(withErrorHandler('system.health', () => system.health())),
  version: os
    .output(z.object({ version: z.string() }))
    .handler(withErrorHandler('system.version', () => system.version()))
})
