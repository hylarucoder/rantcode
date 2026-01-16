import { useMutation, useQuery } from '@tanstack/react-query'
import { orpc } from '@/lib/orpcQuery'
// Types inferred from shared oRPC contract via `orpc` utils; no local alias needed.

export function useProvidersQuery() {
  return useQuery(orpc.providers.get.queryOptions())
}

export function useSetProvidersMutation() {
  return useMutation(orpc.providers.set.mutationOptions())
}

// OpenCode vendors
export function useVendorsQuery() {
  return useQuery(orpc.vendors.get.queryOptions())
}

export function useSetVendorsMutation() {
  return useMutation(orpc.vendors.set.mutationOptions())
}

export function useRunVendorPromptMutation() {
  return useMutation(orpc.vendors.runPrompt.mutationOptions())
}
