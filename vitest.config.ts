import { defineConfig, defineProject } from 'vitest/config'
import path from 'node:path'

const rootDir = import.meta.dirname

/**
 * Vitest Multi-Project Configuration
 *
 * Defines 3 isolated test projects with layer-specific environments:
 * - shared: Node.js environment for pure functions and schemas
 * - main: Node.js environment with Electron mocks
 * - renderer: jsdom environment for React components and hooks
 *
 * Usage:
 *   pnpm test              # Run all tests
 *   pnpm test:shared       # Run shared layer tests only
 *   pnpm test:main         # Run main layer tests only
 *   pnpm test:renderer     # Run renderer layer tests only
 */
export default defineConfig({
  test: {
    projects: [
      // Shared layer: pure functions, utils, schemas
      defineProject({
        test: {
          name: 'shared',
          environment: 'node',
          include: ['src/shared/**/*.test.{ts,tsx}'],
          globals: true,
          clearMocks: true,
          restoreMocks: true
        },
        resolve: {
          alias: {
            '@shared': path.resolve(rootDir, 'src/shared')
          }
        }
      }),

      // Main layer: Electron main process with mocked APIs
      defineProject({
        test: {
          name: 'main',
          environment: 'node',
          include: ['src/main/**/*.test.{ts,tsx}'],
          globals: true,
          clearMocks: true,
          restoreMocks: true,
          setupFiles: ['./src/main/vitest.setup.ts']
        },
        resolve: {
          alias: {
            '@shared': path.resolve(rootDir, 'src/shared'),
            '@main': path.resolve(rootDir, 'src/main')
          }
        }
      }),

      // Renderer layer: React components with jsdom
      defineProject({
        test: {
          name: 'renderer',
          environment: 'jsdom',
          include: ['src/renderer/**/*.test.{ts,tsx}'],
          globals: true,
          clearMocks: true,
          restoreMocks: true,
          setupFiles: ['./src/renderer/vitest.setup.ts']
        },
        resolve: {
          alias: {
            '@': path.resolve(rootDir, 'src/renderer/src'),
            '@renderer': path.resolve(rootDir, 'src/renderer/src'),
            '@shared': path.resolve(rootDir, 'src/shared')
          }
        }
      })
    ]
  }
})
