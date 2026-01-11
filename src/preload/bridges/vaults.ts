import type { ContractRouterClient } from '@orpc/contract'

import type { RantnoteContract } from '@shared/orpc/contract'

export interface VaultsBridge {
  pickRepoPath(): Promise<{ path: string } | null>
}

export function createVaultsBridge(
  client: ContractRouterClient<RantnoteContract>
): VaultsBridge {
  return {
    pickRepoPath: function (): Promise<{ path: string } | null> {
      return client.vaults.pickRepoPath()
    }
  }
}
