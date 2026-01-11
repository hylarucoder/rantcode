import '@testing-library/jest-dom/vitest'
import { vi } from 'vitest'

/**
 * Mock window.api (Electron preload bridge)
 */
vi.stubGlobal('api', {
  docs: {},
  agents: {},
  settings: {},
  notify: {}
})

/**
 * Mock matchMedia for responsive components
 */
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn()
  }))
})

/**
 * Mock ResizeObserver
 */
vi.stubGlobal(
  'ResizeObserver',
  vi.fn().mockImplementation(() => ({
    observe: vi.fn(),
    unobserve: vi.fn(),
    disconnect: vi.fn()
  }))
)
