import { useMutation, useQuery } from '@tanstack/react-query'
import { orpc } from '@/lib/orpcQuery'

export function useRunnersQuery() {
  return useQuery(orpc.runners.get.queryOptions())
}

export function useSetRunnersMutation() {
  return useMutation(orpc.runners.set.mutationOptions())
}

export function useTestCodexRunnerMutation() {
  return useMutation(orpc.runners.testCodex.mutationOptions())
}

// Detection & info
export function useRunnersInfoQuery() {
  return useQuery(orpc.runners.info.queryOptions())
}

// Claude Code tokens
export function useClaudeTokensQuery() {
  return useQuery(orpc.runners.getClaudeTokens.queryOptions())
}

export function useSetClaudeTokensMutation() {
  return useMutation(orpc.runners.setClaudeTokens.mutationOptions())
}
