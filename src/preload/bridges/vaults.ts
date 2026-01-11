import type { ContractRouterClient } from '@orpc/contract'
import type { RantnoteContract } from '@shared/orpc/contract'

export interface VaultsBridge {
  pickRepoPath(): Promise<{ path: string } | null>
}

export function createVaultsBridge(
  client: ContractRouterClient<RantnoteContract>
): VaultsBridge {
  return {
    async pickRepoPath() {
      // 在 preload 上下文内调用，避免渲染进程跨上下文导航代理属性
      return await client.vaults.pickRepoPath()
    }
  }
}
