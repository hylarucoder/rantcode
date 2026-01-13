import { os } from '@orpc/server'
import { z } from 'zod'

import {
  vendorTokensSchema,
  runnerRunInputSchema,
  runnersCatalogSchema,
  runnersInfoSchema
} from '@shared/orpc/schemas'

import { runOpenCodeSDKStreaming, cancelOpenCodeSDK } from '../../runners/opencode-sdk'
import { detectAll } from '../../runners/detect'
import { createJsonStore } from '../../settings/jsonStore'
import { readVendorTokens, writeVendorTokens } from '../../settings/tokens'
import { getActiveWebContents, withErrorHandler, withInputErrorHandler } from '../context'

// Runners store
type RunnersCatalog = z.infer<typeof runnersCatalogSchema>
const runnersStore = createJsonStore<RunnersCatalog>('runners.json')

export const runnersRouter = os.router({
  // Execute runner - All-in OpenCode
  run: os
    .input(runnerRunInputSchema)
    .output(z.object({ traceId: z.string() }))
    .handler(
      withInputErrorHandler('runners.run', async (input) => {
        const wc = getActiveWebContents()
        if (!wc) {
          throw new Error('No active window')
        }
        return runOpenCodeSDKStreaming(wc.id, input)
      })
    ),
  cancel: os
    .input(z.object({ traceId: z.string() }))
    .output(z.object({ ok: z.boolean() }))
    .handler(
      withInputErrorHandler('runners.cancel', async (input) => cancelOpenCodeSDK(input.traceId))
    ),
  // Config management
  get: os
    .output(runnersCatalogSchema)
    .handler(withErrorHandler('runners.get', () => runnersStore.read())),
  set: os
    .input(runnersCatalogSchema)
    .output(runnersCatalogSchema)
    .handler(
      withInputErrorHandler('runners.set', async (input) => {
        await runnersStore.write(input)
        return input
      })
    ),
  info: os.output(runnersInfoSchema).handler(
    withErrorHandler('runners.info', async () => {
      const all = await detectAll()
      return {
        opencode: { version: all.opencode.version }
      }
    })
  ),
  getVendorTokens: os
    .output(vendorTokensSchema)
    .handler(withErrorHandler('runners.getVendorTokens', () => readVendorTokens())),
  setVendorTokens: os
    .input(vendorTokensSchema)
    .output(vendorTokensSchema)
    .handler(
      withInputErrorHandler('runners.setVendorTokens', async (input) => {
        await writeVendorTokens(input)
        return input
      })
    )
})
