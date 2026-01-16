import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Terminal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { TraceSession, TraceEvent } from '@shared/types/trace'
import { useRunnerLogStore, useRunnerTraceStore } from '@renderer/store'
import { TraceEventItem } from './TraceEventItem'

export default function AgentTraceTimeline() {
  // 使用从 main 解析好的 trace 数据
  const sessions = useRunnerTraceStore((state) => state.sessions)
  const clearTrace = useRunnerTraceStore((state) => state.clear)
  // 仅用于下载原始日志
  const runnerLogs = useRunnerLogStore((state) => state.entries)
  const clearLogs = useRunnerLogStore((state) => state.clear)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const [stickToBottom, setStickToBottom] = useState(true)

  // 拼接原始日志用于下载
  const joined = useMemo(() => {
    if (!Array.isArray(runnerLogs) || runnerLogs.length === 0) return ''
    let out = ''
    for (const entry of runnerLogs) {
      const chunk = String(entry.text ?? '')
      if (!chunk) continue
      if (out && !out.endsWith('\n') && !chunk.startsWith('\n')) {
        out += '\n'
      }
      out += chunk
    }
    return out
  }, [runnerLogs])

  const totalEvents = useMemo(
    () => sessions.reduce((acc: number, s: TraceSession) => acc + s.events.length, 0),
    [sessions]
  )

  const getSessionKey = useCallback(
    (session: TraceSession) =>
      session.meta.contextId ??
      session.meta.parentSessionId ??
      `${session.meta.model ?? 'session'}-${session.events.length}`,
    []
  )

  // Track user scroll to decide whether to auto-stick to bottom
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const onScroll = () => {
      const threshold = 64 // px tolerance near bottom
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - threshold
      setStickToBottom(atBottom)
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    // initialize state
    onScroll()
    return () => {
      el.removeEventListener('scroll', onScroll)
    }
  }, [])

  // After updates, scroll to bottom for latest output (only if sticking)
  useEffect(() => {
    if (!stickToBottom) return
    const el = scrollRef.current
    if (!el) return
    // defer to next frame to ensure layout is settled
    const id = requestAnimationFrame(() => {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
    })
    return () => cancelAnimationFrame(id)
  }, [totalEvents, stickToBottom])

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Terminal className="h-4 w-4" />
          <span>Agent Trace</span>
          <span className="text-xs">{sessions.length} sessions</span>
          <span className="text-xs">{totalEvents} events</span>
        </div>
        <div className="ml-auto inline-flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              clearLogs()
              clearTrace()
            }}
          >
            Clear
          </Button>
          <button
            type="button"
            className="text-xs text-primary hover:underline"
            onClick={() => {
              const blob = new Blob([joined], { type: 'text/plain;charset=utf-8' })
              const url = URL.createObjectURL(blob)
              const link = document.createElement('a')
              link.href = url
              link.download = 'conversation.log'
              link.click()
              URL.revokeObjectURL(url)
            }}
          >
            Download raw
          </button>
        </div>
      </div>

      <div ref={scrollRef} className="relative flex-1 overflow-auto pr-1">
        {sessions.map((s: TraceSession, idx: number) => {
          const sessionKey = getSessionKey(s)
          return (
            <div key={sessionKey} className="mb-6">
              <div className="mb-1 text-xs text-muted-foreground">
                Session {idx + 1} — {s.meta.model || 'model'} — {s.meta.contextId || 'id'}
              </div>
              {s.events.map((ev: TraceEvent, i: number) => (
                <TraceEventItem key={`${sessionKey}-${i}`} ev={ev} />
              ))}
            </div>
          )
        })}
        {sessions.length === 0 && (
          <div className="text-sm text-muted-foreground">No events parsed.</div>
        )}

        {/* Jump to latest when user scrolled up */}
        {!stickToBottom && (
          <div className="pointer-events-none sticky bottom-2 flex w-full justify-center">
            <Button
              size="sm"
              variant="secondary"
              className="pointer-events-auto shadow"
              onClick={() => {
                const el = scrollRef.current
                if (!el) return
                el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
                setStickToBottom(true)
              }}
            >
              Jump to latest
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
