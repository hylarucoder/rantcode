/**
 * oRPC Vault Schema Tests
 *
 * 测试 vault 相关的 API 契约 schema
 */

import { describe, it, expect } from 'vitest'
import {
  vaultInfoSchema,
  createVaultInputSchema,
  updateVaultInputSchema,
  removeVaultInputSchema
} from '../vault'

describe('vaultInfoSchema', () => {
  const validVault = {
    id: 'vault-123',
    name: 'My Vault',
    repoPath: '/path/to/repo',
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-02T00:00:00Z'
  }

  it('parses valid vault info', () => {
    const result = vaultInfoSchema.parse(validVault)

    expect(result).toEqual(validVault)
  })

  it('accepts optional lastOpenedAt', () => {
    const withLastOpened = {
      ...validVault,
      lastOpenedAt: '2024-01-03T00:00:00Z'
    }

    const result = vaultInfoSchema.parse(withLastOpened)

    expect(result.lastOpenedAt).toBe('2024-01-03T00:00:00Z')
  })

  it('works without lastOpenedAt', () => {
    const result = vaultInfoSchema.parse(validVault)

    expect(result.lastOpenedAt).toBeUndefined()
  })

  it('rejects missing required fields', () => {
    const missingId = { ...validVault, id: undefined }
    expect(() => vaultInfoSchema.parse(missingId)).toThrowError(/.+/)

    const missingName = { ...validVault, name: undefined }
    expect(() => vaultInfoSchema.parse(missingName)).toThrowError(/.+/)

    const missingPath = { ...validVault, repoPath: undefined }
    expect(() => vaultInfoSchema.parse(missingPath)).toThrowError(/.+/)
  })

  it('rejects invalid field types', () => {
    expect(() => vaultInfoSchema.parse({ ...validVault, id: 123 })).toThrowError(/.+/)
    expect(() => vaultInfoSchema.parse({ ...validVault, name: null })).toThrowError(/.+/)
  })
})

describe('createVaultInputSchema', () => {
  it('parses valid input with repoPath only', () => {
    const input = { repoPath: '/path/to/repo' }

    const result = createVaultInputSchema.parse(input)

    expect(result.repoPath).toBe('/path/to/repo')
    expect(result.name).toBeUndefined()
  })

  it('parses valid input with name', () => {
    const input = { repoPath: '/path/to/repo', name: 'Custom Name' }

    const result = createVaultInputSchema.parse(input)

    expect(result.repoPath).toBe('/path/to/repo')
    expect(result.name).toBe('Custom Name')
  })

  it('rejects missing repoPath', () => {
    expect(() => createVaultInputSchema.parse({})).toThrowError(/.+/)
    expect(() => createVaultInputSchema.parse({ name: 'Name' })).toThrowError(/.+/)
  })

  it('rejects invalid repoPath type', () => {
    expect(() => createVaultInputSchema.parse({ repoPath: 123 })).toThrowError(/.+/)
    expect(() => createVaultInputSchema.parse({ repoPath: null })).toThrowError(/.+/)
  })
})

describe('updateVaultInputSchema', () => {
  it('parses valid input with id only', () => {
    const input = { id: 'vault-123' }

    const result = updateVaultInputSchema.parse(input)

    expect(result.id).toBe('vault-123')
  })

  it('parses valid input with name update', () => {
    const input = { id: 'vault-123', name: 'New Name' }

    const result = updateVaultInputSchema.parse(input)

    expect(result.id).toBe('vault-123')
    expect(result.name).toBe('New Name')
  })

  it('parses valid input with repoPath update', () => {
    const input = { id: 'vault-123', repoPath: '/new/path' }

    const result = updateVaultInputSchema.parse(input)

    expect(result.repoPath).toBe('/new/path')
  })

  it('parses valid input with both name and repoPath', () => {
    const input = {
      id: 'vault-123',
      name: 'New Name',
      repoPath: '/new/path'
    }

    const result = updateVaultInputSchema.parse(input)

    expect(result.name).toBe('New Name')
    expect(result.repoPath).toBe('/new/path')
  })

  it('rejects missing id', () => {
    expect(() => updateVaultInputSchema.parse({})).toThrowError(/.+/)
    expect(() => updateVaultInputSchema.parse({ name: 'Name' })).toThrowError(/.+/)
  })
})

describe('removeVaultInputSchema', () => {
  it('parses valid input', () => {
    const input = { id: 'vault-123' }

    const result = removeVaultInputSchema.parse(input)

    expect(result.id).toBe('vault-123')
  })

  it('rejects missing id', () => {
    expect(() => removeVaultInputSchema.parse({})).toThrowError(/.+/)
  })

  it('rejects invalid id type', () => {
    expect(() => removeVaultInputSchema.parse({ id: 123 })).toThrowError(/.+/)
    expect(() => removeVaultInputSchema.parse({ id: null })).toThrowError(/.+/)
  })

  it('ignores extra fields', () => {
    const input = { id: 'vault-123', extra: 'ignored' }

    const result = removeVaultInputSchema.parse(input)

    expect(result.id).toBe('vault-123')
    expect((result as Record<string, unknown>).extra).toBeUndefined()
  })
})
