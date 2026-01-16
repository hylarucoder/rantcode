/**
 * Session / Agent Session Test Fixtures
 */

export type SessionStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled'

export interface SessionFixture {
  id: string
  vaultId: string
  prompt: string
  status: SessionStatus
  startedAt: number
  completedAt?: number
  error?: string
  model?: string
  costUsd?: number
  durationMs?: number
}

let sessionCounter = 0

export function createSessionFixture(overrides: Partial<SessionFixture> = {}): SessionFixture {
  sessionCounter++
  const now = Date.now()
  return {
    id: `session-${sessionCounter}`,
    vaultId: `vault-1`,
    prompt: `Test prompt ${sessionCounter}`,
    status: 'pending',
    startedAt: now,
    ...overrides
  }
}

export function createCompletedSession(overrides: Partial<SessionFixture> = {}): SessionFixture {
  const now = Date.now()
  return createSessionFixture({
    status: 'completed',
    completedAt: now,
    durationMs: 5000,
    costUsd: 0.05,
    model: 'claude-sonnet-4-20250514',
    ...overrides
  })
}

export function createFailedSession(
  error: string,
  overrides: Partial<SessionFixture> = {}
): SessionFixture {
  const now = Date.now()
  return createSessionFixture({
    status: 'failed',
    completedAt: now,
    error,
    ...overrides
  })
}

export function resetSessionCounter(): void {
  sessionCounter = 0
}
