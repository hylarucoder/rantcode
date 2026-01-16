import { beforeEach, describe, expect, it } from 'vitest'
import { useAppStore } from '../appStore'

beforeEach(() => {
  useAppStore.setState({ activeVaultId: null })
})

describe('useAppStore', () => {
  it('defaults to null', () => {
    expect(useAppStore.getState().activeVaultId).toBeNull()
  })

  it('sets active vault id', () => {
    useAppStore.getState().setActiveVaultId('vault-1')
    expect(useAppStore.getState().activeVaultId).toBe('vault-1')
  })

  it('clears active vault id', () => {
    useAppStore.setState({ activeVaultId: 'vault-1' })
    useAppStore.getState().setActiveVaultId(null)
    expect(useAppStore.getState().activeVaultId).toBeNull()
  })

  it('persists active vault id', () => {
    useAppStore.getState().setActiveVaultId('vault-2')
    const raw = localStorage.getItem('rantnote.app')
    expect(raw).toBeTruthy()
    const stored = JSON.parse(raw ?? '{}') as { state?: { activeVaultId?: string } }
    expect(stored.state?.activeVaultId).toBe('vault-2')
  })
})
