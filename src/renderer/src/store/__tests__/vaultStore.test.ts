import { afterEach, describe, expect, it, vi } from 'vitest'
import { useVaultStore } from '../vaultStore'

type VaultBridge = { pickRepoPath: () => Promise<{ path: string } | null> }
type ApiBridge = { vaults?: VaultBridge }

const getWindowApi = () => (window as typeof window & { api?: ApiBridge }).api
const setWindowApi = (api: ApiBridge | undefined) => {
  ;(window as typeof window & { api?: ApiBridge }).api = api
}

const originalApi = getWindowApi()

afterEach(() => {
  setWindowApi(originalApi)
})

describe('useVaultStore', () => {
  it('throws when vault bridge is missing', async () => {
    setWindowApi({})
    await expect(useVaultStore.getState().pickRepoPath()).rejects.toThrow(
      'vaults bridge is unavailable'
    )
  })

  it('returns picked path from bridge', async () => {
    const pickRepoPath = vi.fn().mockResolvedValue({ path: '/tmp/vault' })
    setWindowApi({ vaults: { pickRepoPath } })
    await expect(useVaultStore.getState().pickRepoPath()).resolves.toBe('/tmp/vault')
    expect(pickRepoPath).toHaveBeenCalled()
  })

  it('returns null when bridge resolves null', async () => {
    const pickRepoPath = vi.fn().mockResolvedValue(null)
    setWindowApi({ vaults: { pickRepoPath } })
    await expect(useVaultStore.getState().pickRepoPath()).resolves.toBeNull()
  })
})
