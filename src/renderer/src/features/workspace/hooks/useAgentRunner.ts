import { useCallback } from 'react'
import type { RunnerEvent, RunnerRunOptions } from '@shared/types/webui'

/**
 * Runners Bridge 类型定义
 */
interface RunnerBridge {
  run: (opts: RunnerRunOptions) => Promise<{ traceId: string }>
  subscribe: (handler: (event: RunnerEvent) => void) => () => void
  cancel: (traceId: string) => Promise<{ ok: boolean }>
}

/**
 * 从 window.api 获取 runners bridge，带类型安全
 */
function getRunnerBridge(): RunnerBridge {
  const api = (window as { api?: { runners?: RunnerBridge } }).api
  const bridge = api?.runners
  if (!bridge) {
    throw new Error('Runner bridge unavailable')
  }
  return bridge
}

/**
 * Thin wrapper over window.api.runners to normalize run/subscribe usage.
 * Keeps renderer code decoupled from the global bridge details.
 */
export function useAgentRunner() {
  const run = useCallback(async (opts: RunnerRunOptions) => {
    return getRunnerBridge().run(opts)
  }, [])

  const subscribe = useCallback((handler: (event: RunnerEvent) => void) => {
    return getRunnerBridge().subscribe(handler)
  }, [])

  const cancel = useCallback(async (traceId: string) => {
    return getRunnerBridge().cancel(traceId)
  }, [])

  return { run, subscribe, cancel }
}
