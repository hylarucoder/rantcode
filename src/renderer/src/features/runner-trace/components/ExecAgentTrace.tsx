import { useEffect, useMemo, useRef, useState } from 'react'
import type { TraceSession } from '@shared/types/trace'
import { useAutoScrollBottom } from '@/hooks/useAutoScroll'
import { cn } from '@/lib/utils'
import { TraceEventItem } from './TraceEventItem'
import { useRunnerTraceStore } from '@renderer/store'

interface ExecLogEntry {
  id: string
  stream: 'stdout' | 'stderr'
  text: string
}

const getSessionKey = (session: TraceSession): string =>
  session.meta.contextId ??
  session.meta.parentSessionId ??
  `${session.meta.model ?? 'session'}-${session.events.length}`

/** Session 追踪块 */
function SessionTraceBlock({ session, sessionKey }: { session: TraceSession; sessionKey: string }) {
  return (
    <div className="mb-2">
      {session.events.map((ev, i) => (
        <TraceEventItem key={`${sessionKey}-${i}`} ev={ev} useHumanizeDuration />
      ))}
    </div>
  )
}

export default function ExecAgentTrace({ logs }: { logs: ExecLogEntry[] }) {
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const [stickToBottom, setStickToBottom] = useState(true)

  // 使用从 main 解析好的 trace 数据
  const sessions = useRunnerTraceStore((state) => state.sessions)

  const totalEvents = useMemo(
    () => sessions.reduce((acc: number, s: TraceSession) => acc + s.events.length, 0),
    [sessions]
  )

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const onScroll = () => {
      const threshold = 48
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - threshold
      setStickToBottom(atBottom)
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => el.removeEventListener('scroll', onScroll)
  }, [])

  useAutoScrollBottom(scrollRef, stickToBottom, [totalEvents])

  return (
    <div ref={scrollRef} className="max-h-64 overflow-auto">
      {sessions.map((s: TraceSession) => {
        const sessionKey = getSessionKey(s)
        return <SessionTraceBlock key={sessionKey} session={s} sessionKey={sessionKey} />
      })}
      {sessions.length === 0 && (
        <div className="space-y-1">
          <div className="text-[11px] text-muted-foreground">
            No parsed trace events. Showing raw logs:
          </div>
          {logs.map((entry) => (
            <pre
              key={entry.id}
              className={cn(
                'whitespace-pre-wrap rounded-md bg-background/80 px-2 py-1 text-[11px] font-mono',
                entry.stream === 'stderr' ? 'text-red-300' : 'text-foreground'
              )}
            >
              <span className="mr-2 opacity-70">[{entry.stream}]</span>
              {entry.text}
            </pre>
          ))}
        </div>
      )}
    </div>
  )
}
