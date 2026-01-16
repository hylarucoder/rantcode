import { useMutation, useQuery } from '@tanstack/react-query'
import { orpc } from '@/lib/orpcQuery'
import type { VaultInfo } from '@/types'

function requireVaultsNamespace() {
  type VaultsNamespace = {
    list: { call: () => Promise<VaultInfo[]> }
    add: { call: (input: { repoPath: string; name?: string }) => Promise<VaultInfo> }
    remove: { call: (input: { id: string }) => Promise<{ ok: boolean }> }
    pickRepoPath: { call: () => Promise<{ path: string } | null> }
  }
  const vaults = (orpc as { vaults?: VaultsNamespace }).vaults
  if (!vaults) {
    console.error('[oRPC] orpc.vaults is undefined. orpc:', orpc)
    throw new Error('oRPC vaults namespace is unavailable')
  }
  return vaults
}

export function useVaultsQuery() {
  return useQuery({
    queryKey: ['vaults', 'list'],
    queryFn: async () => {
      const { list } = requireVaultsNamespace()
      return list.call()
    }
  })
}

export function useAddVaultMutation() {
  return useMutation({
    mutationFn: async (input: { repoPath: string; name?: string }) => {
      const { add } = requireVaultsNamespace()
      return await add.call(input)
    }
  })
}

export function useRemoveVaultMutation() {
  return useMutation({
    mutationFn: async (input: { id: string }) => {
      const { remove } = requireVaultsNamespace()
      return await remove.call(input)
    }
  })
}

export async function pickRepoPath(): Promise<string | null> {
  const api = (
    window as unknown as {
      api?: { vaults?: { pickRepoPath: () => Promise<{ path: string } | null> } }
    }
  ).api
  const bridge = api?.vaults
  if (!bridge?.pickRepoPath) {
    throw new Error('vaults bridge is unavailable')
  }
  const result = await bridge.pickRepoPath()
  return result?.path ?? null
}
