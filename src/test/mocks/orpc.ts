/**
 * oRPC Client Mocks
 *
 * 用于 renderer 层测试的 oRPC API mock
 */

import { vi } from 'vitest'

export interface MockApiClient {
  vaults: {
    list: ReturnType<typeof vi.fn>
    get: ReturnType<typeof vi.fn>
    create: ReturnType<typeof vi.fn>
    update: ReturnType<typeof vi.fn>
    delete: ReturnType<typeof vi.fn>
  }
  docs: {
    list: ReturnType<typeof vi.fn>
    get: ReturnType<typeof vi.fn>
    save: ReturnType<typeof vi.fn>
  }
  runners: {
    list: ReturnType<typeof vi.fn>
    start: ReturnType<typeof vi.fn>
    stop: ReturnType<typeof vi.fn>
  }
  settings: {
    get: ReturnType<typeof vi.fn>
    set: ReturnType<typeof vi.fn>
  }
  system: {
    getInfo: ReturnType<typeof vi.fn>
  }
}

export function createMockApiClient(): MockApiClient {
  return {
    vaults: {
      list: vi.fn(() => Promise.resolve([])),
      get: vi.fn(() => Promise.resolve(null)),
      create: vi.fn(() => Promise.resolve({ id: 'new-vault' })),
      update: vi.fn(() => Promise.resolve({ success: true })),
      delete: vi.fn(() => Promise.resolve({ success: true }))
    },
    docs: {
      list: vi.fn(() => Promise.resolve([])),
      get: vi.fn(() => Promise.resolve(null)),
      save: vi.fn(() => Promise.resolve({ success: true }))
    },
    runners: {
      list: vi.fn(() => Promise.resolve([])),
      start: vi.fn(() => Promise.resolve({ sessionId: 'session-1' })),
      stop: vi.fn(() => Promise.resolve({ success: true }))
    },
    settings: {
      get: vi.fn(() => Promise.resolve({})),
      set: vi.fn(() => Promise.resolve({ success: true }))
    },
    system: {
      getInfo: vi.fn(() =>
        Promise.resolve({
          platform: 'darwin',
          version: '0.0.1-test'
        })
      )
    }
  }
}

/**
 * 创建预配置了返回值的 API client mock
 */
export function createMockApiClientWithData<T extends Partial<MockApiClient>>(
  overrides: T
): MockApiClient {
  const base = createMockApiClient()
  return {
    ...base,
    ...overrides,
    vaults: { ...base.vaults, ...overrides.vaults },
    docs: { ...base.docs, ...overrides.docs },
    runners: { ...base.runners, ...overrides.runners },
    settings: { ...base.settings, ...overrides.settings },
    system: { ...base.system, ...overrides.system }
  }
}
