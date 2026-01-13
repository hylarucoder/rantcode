import { z } from 'zod'

import { createJsonStore } from './jsonStore'

export const vendorTokensSchema = z.object({
  official: z.string().optional(),
  kimi: z.string().optional(),
  glm: z.string().optional(),
  minimax: z.string().optional()
})

export type VendorTokens = z.infer<typeof vendorTokensSchema>

const tokensStore = createJsonStore<VendorTokens>('vendor.tokens.json', {
  defaultValue: {},
  schema: vendorTokensSchema
})

export function readVendorTokens(): Promise<VendorTokens> {
  return tokensStore.read()
}

export function writeVendorTokens(data: VendorTokens): Promise<void> {
  return tokensStore.write(data)
}
