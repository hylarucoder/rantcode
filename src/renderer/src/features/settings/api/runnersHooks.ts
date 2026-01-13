import { useMutation, useQuery } from '@tanstack/react-query'
import { orpc } from '@/lib/orpcQuery'

export function useRunnersQuery() {
  return useQuery(orpc.runners.get.queryOptions())
}

export function useSetRunnersMutation() {
  return useMutation(orpc.runners.set.mutationOptions())
}

// Detection & info
export function useRunnersInfoQuery() {
  return useQuery(orpc.runners.info.queryOptions())
}

// Vendor tokens
export function useVendorTokensQuery() {
  return useQuery(orpc.runners.getVendorTokens.queryOptions())
}

export function useSetVendorTokensMutation() {
  return useMutation(orpc.runners.setVendorTokens.mutationOptions())
}
