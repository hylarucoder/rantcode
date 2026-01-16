import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  configureAuthForRunner,
  configureAuthWithToken,
  extractTextFromParts,
  getProviderConfig,
  getProviderConfigForRunner,
  resolveErrorMessage
} from '../utils'
import type { OpenCodeClient } from '../types'
import { readVendorTokens } from '../../../settings/tokens'

vi.mock('../../../settings/tokens', () => ({
  readVendorTokens: vi.fn()
}))

describe('opencode utils', () => {
  beforeEach(() => {
    vi.mocked(readVendorTokens).mockResolvedValue({})
  })

  describe('resolveErrorMessage', () => {
    it('handles string errors', () => {
      expect(resolveErrorMessage('boom')).toBe('boom')
    })

    it('handles data.message errors', () => {
      expect(resolveErrorMessage({ data: { message: 'bad' } })).toBe('bad')
    })

    it('handles message errors', () => {
      expect(resolveErrorMessage({ message: 'failed' })).toBe('failed')
    })

    it('handles name errors', () => {
      expect(resolveErrorMessage({ name: 'ErrorName' })).toBe('ErrorName')
    })

    it('handles unknown errors', () => {
      expect(resolveErrorMessage(null)).toBe('Unknown error')
    })
  })

  describe('getProviderConfig', () => {
    it('falls back to default provider/model', () => {
      expect(getProviderConfig()).toEqual({
        providerId: 'anthropic',
        modelId: 'claude-sonnet-4-20250514'
      })
    })

    it('uses vendor defaults and lowercases when required', () => {
      const config = getProviderConfig('glm')
      expect(config.providerId).toBe('zhipuai')
      expect(config.modelId).toBe('glm-4.7')
    })

    it('uses model override and still lowercases when required', () => {
      const config = getProviderConfig('glm', 'CUSTOM')
      expect(config.modelId).toBe('custom')
    })

    it('uses override with unknown vendor', () => {
      const config = getProviderConfig('unknown', 'custom-model')
      expect(config.providerId).toBe('anthropic')
      expect(config.modelId).toBe('custom-model')
    })
  })

  describe('getProviderConfigForRunner', () => {
    it('maps runner to vendor config', () => {
      const config = getProviderConfigForRunner('opencode-glm')
      expect(config.providerId).toBe('zhipuai')
      expect(config.modelId).toBe('glm-4.7')
    })
  })

  describe('configureAuthWithToken', () => {
    it('sets auth with provider and token', async () => {
      const client = {
        auth: {
          set: vi.fn()
        }
      } as unknown as OpenCodeClient

      await configureAuthWithToken(client, 'anthropic', 'token')

      expect(client.auth.set).toHaveBeenCalledWith({
        path: { id: 'anthropic' },
        body: { type: 'api', key: 'token' }
      })
    })
  })

  describe('configureAuthForRunner', () => {
    it('no-ops when no token is available', async () => {
      const client = {
        auth: {
          set: vi.fn()
        }
      } as unknown as OpenCodeClient

      await configureAuthForRunner(client, 'opencode')

      expect(client.auth.set).not.toHaveBeenCalled()
    })

    it('authenticates for default runner', async () => {
      vi.mocked(readVendorTokens).mockResolvedValue({ official: 'token' })
      const client = {
        auth: {
          set: vi.fn()
        }
      } as unknown as OpenCodeClient

      await configureAuthForRunner(client, 'opencode')

      expect(client.auth.set).toHaveBeenCalledWith({
        path: { id: 'anthropic' },
        body: { type: 'api', key: 'token' }
      })
    })

    it('authenticates for vendor runner', async () => {
      vi.mocked(readVendorTokens).mockResolvedValue({ glm: 'glm-token' })
      const client = {
        auth: {
          set: vi.fn()
        }
      } as unknown as OpenCodeClient

      await configureAuthForRunner(client, 'opencode-glm')

      expect(client.auth.set).toHaveBeenCalledWith({
        path: { id: 'zhipuai' },
        body: { type: 'api', key: 'glm-token' }
      })
    })
  })

  describe('extractTextFromParts', () => {
    it('joins text parts only', () => {
      const result = extractTextFromParts([
        { type: 'text', text: 'hello' },
        { type: 'image', text: 'ignore' },
        { type: 'text', text: ' world' },
        { type: 'text' }
      ])
      expect(result).toBe('hello world')
    })

    it('handles empty input', () => {
      expect(extractTextFromParts()).toBe('')
    })
  })
})
