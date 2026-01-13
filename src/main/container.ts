/**
 * Lightweight Dependency Injection Container
 *
 * A minimal DI container for managing service lifecycles in the main process.
 * Provides lazy initialization and singleton management without heavy frameworks.
 *
 * Benefits:
 * - Testability: Easy to mock services in tests
 * - Loose coupling: Services don't directly import each other
 * - Lifecycle management: Centralized initialization and cleanup
 *
 * Usage:
 * ```ts
 * // Register services
 * container.register('fs', () => new FsService())
 * container.register('git', () => new GitService())
 *
 * // Resolve services (lazy initialization)
 * const fs = container.resolve<FsService>('fs')
 *
 * // In tests
 * container.register('fs', () => mockFsService)
 * ```
 */

type Factory<T> = () => T

class Container {
  private factories = new Map<string, Factory<unknown>>()
  private instances = new Map<string, unknown>()

  /**
   * Register a service factory
   * @param token - Unique identifier for the service
   * @param factory - Factory function that creates the service instance
   */
  register<T>(token: string, factory: Factory<T>): this {
    this.factories.set(token, factory)
    // Clear existing instance to allow re-registration (useful for testing)
    this.instances.delete(token)
    return this
  }

  /**
   * Resolve a service by token (lazy initialization)
   * @param token - Unique identifier for the service
   * @returns The service instance
   */
  resolve<T>(token: string): T {
    // Return cached instance if available
    if (this.instances.has(token)) {
      return this.instances.get(token) as T
    }

    // Create new instance from factory
    const factory = this.factories.get(token)
    if (!factory) {
      throw new Error(`Service not registered: ${token}`)
    }

    const instance = factory() as T
    this.instances.set(token, instance)
    return instance
  }

  /**
   * Check if a service is registered
   */
  has(token: string): boolean {
    return this.factories.has(token)
  }

  /**
   * Clear all instances (useful for testing)
   * Keeps factories registered
   */
  clearInstances(): void {
    this.instances.clear()
  }

  /**
   * Reset container completely (useful for testing)
   */
  reset(): void {
    this.factories.clear()
    this.instances.clear()
  }
}

/**
 * Service tokens for type-safe resolution
 */
export const ServiceTokens = {
  SYSTEM: 'system',
  FS: 'fs',
  GIT: 'git',
  YOUTUBE: 'youtube',
  VAULTS: 'vaults',
  LOGGER: 'logger'
} as const

/**
 * Global container instance
 * Initialize with setupContainer() before using
 */
export const container = new Container()

/**
 * Initialize all services in the container
 * Call this during app startup
 */
export async function setupContainer(): Promise<void> {
  // Lazy imports to avoid circular dependencies
  const { SystemService } = await import('./services/system')
  const { FsService } = await import('./services/fs')
  const { GitService } = await import('./services/git')
  const { YouTubeService } = await import('./services/youtube')
  const { VaultService } = await import('./services/vaults')
  const { loggerService } = await import('./services/loggerService')

  container
    .register(ServiceTokens.SYSTEM, () => new SystemService())
    .register(ServiceTokens.FS, () => new FsService())
    .register(ServiceTokens.GIT, () => new GitService())
    .register(ServiceTokens.YOUTUBE, () => new YouTubeService())
    .register(ServiceTokens.VAULTS, () => new VaultService())
    .register(ServiceTokens.LOGGER, () => loggerService)
}
