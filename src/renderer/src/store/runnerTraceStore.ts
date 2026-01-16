import { useEffect } from 'react'
import { create } from 'zustand'
import type { RunnerEvent } from '@shared/types/webui'
import type { TraceSession } from '@shared/types/trace'

interface RunnerTraceState {
  /** 当前的 trace sessions（从 main 解析后发送） */
  sessions: TraceSession[]
  /** 当前 trace ID */
  traceId: string | null
  /** 从 RunnerEvent 更新 trace 数据 */
  updateFromEvent: (event: RunnerEvent) => void
  /** 清空 trace 数据 */
  clear: () => void
}

export const useRunnerTraceStore = create<RunnerTraceState>((set) => ({
  sessions: [],
  traceId: null,
  updateFromEvent: (event) =>
    set((state) => {
      if (event.type === 'start') {
        return { ...state, traceId: event.traceId, sessions: [] }
      }
      if (event.type === 'trace') {
        // 直接使用从 main 解析好的 sessions
        return { ...state, sessions: event.sessions as TraceSession[] }
      }
      return state
    }),
  clear: () => set({ sessions: [], traceId: null })
}))

export function useRunnerTraceSubscription(): void {
  const updateFromEvent = useRunnerTraceStore((state) => state.updateFromEvent)

  useEffect(() => {
    const w = window as unknown as {
      agents?: { subscribe?: (h: (e: RunnerEvent) => void) => () => void }
    }
    const runnerBridge = w.agents
    if (!runnerBridge?.subscribe) return undefined
    const unsubscribe = runnerBridge.subscribe((event: RunnerEvent) => {
      updateFromEvent(event)
    })
    return () => {
      unsubscribe()
    }
  }, [updateFromEvent])
}
