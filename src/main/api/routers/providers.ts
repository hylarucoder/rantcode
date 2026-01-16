import { os } from '@orpc/server'
import { z } from 'zod'

import {
  catalogSchema,
  vendorRunInputSchema,
  vendorsCatalogSchema,
  vendorTestResultSchema
} from '@shared/orpc/schemas'

import { runOpenCodeSDKTest } from '../../runners/opencode-sdk'
import { createJsonStore } from '../../settings/jsonStore'
import { withErrorHandler, withInputErrorHandler } from '../context'

// Providers store
type Catalog = z.infer<typeof catalogSchema>
const providersStore = createJsonStore<Catalog>('providers.json')

// Vendors store
type VendorsCatalog = z.infer<typeof vendorsCatalogSchema>
const vendorsStore = createJsonStore<VendorsCatalog>('vendors.json', {
  schema: vendorsCatalogSchema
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
  get: os
    .output(vendorsCatalogSchema)
    .handler(withErrorHandler('vendors.get', () => vendorsStore.read())),
  set: os
    .input(vendorsCatalogSchema)
    .output(vendorsCatalogSchema)
    .handler(
      withInputErrorHandler('vendors.set', async (input) => {
        await vendorsStore.write(input)
        return input
      })
    ),
  runPrompt: os
    .input(vendorRunInputSchema)
    .output(vendorTestResultSchema)
    .handler(withInputErrorHandler('vendors.runPrompt', async (input) => runOpenCodeSDKTest(input)))
})
