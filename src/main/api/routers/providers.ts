import { os } from '@orpc/server'
import { z } from 'zod'

import {
  catalogSchema,
  claudeVendorRunInputSchema,
  claudeVendorsCatalogSchema,
  claudeVendorTestResultSchema
} from '@shared/orpc/schemas'

import { runOpenCodeSDKTest } from '../../runners/opencode-sdk'
import { createJsonStore } from '../../settings/jsonStore'
import { withErrorHandler, withInputErrorHandler } from '../context'

// Providers store
type Catalog = z.infer<typeof catalogSchema>
const providersStore = createJsonStore<Catalog>('providers.json')

// Vendors store (Claude Code)
type ClaudeVendorsCatalog = z.infer<typeof claudeVendorsCatalogSchema>
const vendorsStore = createJsonStore<ClaudeVendorsCatalog>('vendors.json', {
  schema: claudeVendorsCatalogSchema
})

export const providersRouter = os.router({
  get: os
    .output(catalogSchema)
    .handler(withErrorHandler('providers.get', () => providersStore.read())),
  set: os
    .input(catalogSchema)
    .output(catalogSchema)
    .handler(
      withInputErrorHandler('providers.set', async (input) => {
        await providersStore.write(input)
        return input
      })
    )
})

export const vendorsRouter = os.router({
  getClaudeCode: os
    .output(claudeVendorsCatalogSchema)
    .handler(withErrorHandler('vendors.getClaudeCode', () => vendorsStore.read())),
  setClaudeCode: os
    .input(claudeVendorsCatalogSchema)
    .output(claudeVendorsCatalogSchema)
    .handler(
      withInputErrorHandler('vendors.setClaudeCode', async (input) => {
        await vendorsStore.write(input)
        return input
      })
    ),
  runClaudePrompt: os
    .input(claudeVendorRunInputSchema)
    .output(claudeVendorTestResultSchema)
    .handler(
      withInputErrorHandler('vendors.runClaudePrompt', async (input) => runOpenCodeSDKTest(input))
    )
})
