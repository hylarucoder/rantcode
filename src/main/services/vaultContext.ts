/**
 * 后端 Vault 上下文管理
 *
 * 用于跟踪当前活跃的 vault（主要用于日志和调试）
 */
export class NoActiveVaultError extends Error {
  constructor() {
    super('No active vault. Please select a vault first.')
    this.name = 'NoActiveVaultError'
  }
}

class VaultContextManager {
  private activeVaultId: string | null = null

  setActiveVault(vaultId: string): void {
    this.activeVaultId = vaultId
  }

  getActiveVault(): string | null {
    return this.activeVaultId
  }

  getActiveVaultOrThrow(): string {
    const vaultId = this.activeVaultId
    if (!vaultId) {
      throw new NoActiveVaultError()
    }
    return vaultId
  }

  clearActiveVault(): void {
    this.activeVaultId = null
  }

  /**
   * 验证 vaultId 存在
   */
  async validateVaultId(vaultId: string): Promise<void> {
    const { resolveVaultById } = await import('./vaults')
    const vault = await resolveVaultById(vaultId)
    if (!vault) {
      throw new Error(`Vault ${vaultId} not found`)
    }
  }
}

export const vaultContextManager = new VaultContextManager()
