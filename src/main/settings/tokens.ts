import { createJsonStore } from './jsonStore'
import { vendorTokensSchema, type VendorTokens } from '@shared/orpc/schemas/runner'

export { vendorTokensSchema, type VendorTokens }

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
