/**
 * Centralized API module for renderer process
 *
 * This module re-exports the oRPC client and provides domain-specific API utilities.
 * Instead of importing orpc directly throughout the codebase, import from this module.
 *
 * Benefits:
 * - Single point of import for all API calls
 * - Easier to mock for testing
 * - Consistent error handling can be added here
 * - Type-safe API surface
 *
 * Usage:
 * ```ts
 * import { api } from '@/api'
 *
 * // Query options for TanStack Query
 * const { data } = useQuery(api.vaults.list.queryOptions())
 *
 * // Direct calls
 * await api.vaults.setActive.call({ vaultId })
 * ```
 */

export { orpc as api } from '@/lib/orpcQuery'
