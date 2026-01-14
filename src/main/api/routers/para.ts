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
import { vaultContextManager } from '../../services/vaultContext'
import { withInputErrorHandler } from '../context'

function getActiveVaultId(): string {
  const vaultId = vaultContextManager.getActiveVault()
  if (!vaultId) {
    throw new Error('No active vault. Please select a vault first.')
  }
  return vaultId
}

export const paraRouter = os.router({
  getConfig: os
    .input(paraGetConfigInputSchema)
    .output(paraGetConfigResultSchema)
    .handler(
      withInputErrorHandler('para.getConfig', async () => {
        const vaultId = getActiveVaultId()
        return paraConfigService.getConfig(vaultId)
      })
    ),

  updateConfig: os
    .input(paraUpdateConfigInputSchema)
    .output(paraUpdateConfigResultSchema)
    .handler(
      withInputErrorHandler('para.updateConfig', async (input) => {
        const vaultId = getActiveVaultId()
        return paraConfigService.updateConfig(vaultId, input.config)
      })
    ),

  detect: os
    .input(paraDetectInputSchema)
    .output(paraDetectResultSchema)
    .handler(
      withInputErrorHandler('para.detect', async () => {
        const vaultId = getActiveVaultId()
        return paraConfigService.detect(vaultId)
      })
    )
})
