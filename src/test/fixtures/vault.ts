/**
 * Vault Test Fixtures
 */

export interface VaultFixture {
  id: string
  name: string
  path: string
  description?: string
  createdAt: number
  updatedAt: number
}

let vaultCounter = 0

export function createVaultFixture(overrides: Partial<VaultFixture> = {}): VaultFixture {
  vaultCounter++
  const now = Date.now()
  return {
    id: `vault-${vaultCounter}`,
    name: `Test Vault ${vaultCounter}`,
    path: `/mock/path/vault-${vaultCounter}`,
    description: `Test vault description ${vaultCounter}`,
    createdAt: now,
    updatedAt: now,
    ...overrides
  }
}

export function createVaultFixtures(
  count: number,
  overrides: Partial<VaultFixture> = {}
): VaultFixture[] {
  return Array.from({ length: count }, () => createVaultFixture(overrides))
}

export function resetVaultCounter(): void {
  vaultCounter = 0
}
