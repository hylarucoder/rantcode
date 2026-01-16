import { os } from '@orpc/server'
import { z } from 'zod'

import {
  createVaultInputSchema,
  okResponseSchema,
  removeVaultInputSchema,
  updateVaultInputSchema,
  vaultInfoSchema
} from '@shared/orpc/schemas'

import { agentsService } from '../../services/agents'
import { commandsService } from '../../services/commands'
import { mcpService } from '../../services/mcp'
import { getActiveVault, setActiveVault, VaultService } from '../../services/vaults'
import { withErrorHandler, withInputErrorHandler } from '../context'

const vaults = new VaultService()

export const vaultsRouter = os.router({
  list: os
    .output(vaultInfoSchema.array())
    .handler(withErrorHandler('vaults.list', () => vaults.list())),
  add: os
    .input(createVaultInputSchema)
    .output(vaultInfoSchema)
    .handler(withInputErrorHandler('vaults.add', (input) => vaults.add(input))),
  update: os
    .input(updateVaultInputSchema)
    .output(vaultInfoSchema)
    .handler(withInputErrorHandler('vaults.update', (input) => vaults.update(input))),
  remove: os
    .input(removeVaultInputSchema)
    .output(okResponseSchema)
    .handler(withInputErrorHandler('vaults.remove', (input) => vaults.remove(input))),
  setActive: os
    .input(z.object({ vaultId: z.string() }))
    .output(z.object({ ok: z.boolean() }))
    .handler(
      withInputErrorHandler('vaults.setActive', async (input) => {
        setActiveVault(input.vaultId)
        // Update agents service with project directory
        const vaultList = await vaults.list()
        const vault = vaultList.find((v: { id: string }) => v.id === input.vaultId)
        if (vault) {
          agentsService.setProjectDir(vault.repoPath)
          mcpService.setProjectDir(vault.repoPath)
          commandsService.setProjectDir(vault.repoPath)
        }
        return { ok: true }
      })
    ),
  getActive: os.output(z.object({ vaultId: z.string().nullable() })).handler(
    withErrorHandler('vaults.getActive', async () => {
      return { vaultId: getActiveVault() }
    })
  ),
  pickRepoPath: os
    .output(z.union([z.object({ path: z.string() }), z.null()]))
    .handler(withErrorHandler('vaults.pickRepoPath', () => vaults.pickRepoPath()))
})

// Export service for reuse
export { vaults as vaultService }
