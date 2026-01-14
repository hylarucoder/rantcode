/**
 * PARA Configuration Router
 *
 * Exposes PARA directory configuration via RPC.
 */

import { os } from '@orpc/server'

import {
  paraGetConfigInputSchema,
  paraGetConfigResultSchema,
  paraUpdateConfigInputSchema,
  paraUpdateConfigResultSchema,
  paraDetectInputSchema,
  paraDetectResultSchema
} from '@shared/orpc/schemas'

import { paraConfigService } from '../../services/paraConfig'
import { withErrorHandler, withInputErrorHandler } from '../context'

export const paraRouter = os.router({
  getConfig: os
    .input(paraGetConfigInputSchema)
    .output(paraGetConfigResultSchema)
    .handler(withErrorHandler('para.getConfig', () => paraConfigService.getConfig())),

  updateConfig: os
    .input(paraUpdateConfigInputSchema)
    .output(paraUpdateConfigResultSchema)
    .handler(
      withInputErrorHandler('para.updateConfig', (input) =>
        paraConfigService.updateConfig(input.config)
      )
    ),

  detect: os
    .input(paraDetectInputSchema)
    .output(paraDetectResultSchema)
    .handler(withErrorHandler('para.detect', () => paraConfigService.detect()))
})
