import { useEffect, useMemo, useRef, useState } from 'react'
import { parseAgentTrace, type TraceSession } from '@/lib/logParsers'
import { useAutoScrollBottom } from '@/shared/hooks/useAutoScroll'
import { cn } from '@/lib/utils'
import { TraceEventItem } from './TraceEventItem'

interface ExecLogEntry {
  id: string
  stream: 'stdout' | 'stderr'
  text: string
}

/** Session 追踪块 */
function SessionTraceBlock({ session, index }: { session: TraceSession; index: number }) {
  return (
    <div className="mb-2">
      {session.events.map((ev, i) => (
        <TraceEventItem key={`${session.meta.contextId ?? index}-${i}`} ev={ev} useHumanizeDuration />
      ))}
    </div>
  )
}

export default function ExecAgentTrace({ logs }: { logs: ExecLogEntry[] }) {
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const [stickToBottom, setStickToBottom] = useState(true)

  // Join logs stream into a single text in arrival order
  const joined = useMemo(() => {
    if (!Array.isArray(logs) || logs.length === 0) return ''
    let out = ''
    for (const entry of logs) {
      const chunk = String(entry.text ?? '')
      // Ensure line break boundaries when chunks are partial lines
      if (out && !out.endsWith('\n') && !chunk.startsWith('\n')) out += '\n'
      out += chunk
    }
    return out
  }, [logs])

  const sessions = useMemo(() => {
    try {
      return parseAgentTrace(joined || '')
    } catch {
      return []
    }
  }, [joined])

  const totalEvents = useMemo(
    () => sessions.reduce((acc, s) => acc + s.events.length, 0),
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
      {sessions.map((s, idx) => (
        <SessionTraceBlock key={idx} session={s} index={idx} />
      ))}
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
