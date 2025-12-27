import { useEffect, useMemo, useRef, useState } from 'react'
import { Info } from 'lucide-react'
import { parseAgentTrace, type TraceSession } from '@/lib/logParsers'
import { useAutoScrollBottom } from '@/shared/hooks/useAutoScroll'
import { cn } from '@/lib/utils'
import { TraceEventItem } from './TraceEventItem'

interface ExecLogEntry {
  id: string
  stream: 'stdout' | 'stderr'
  text: string
}

/** Session 信息 Popover */
function SessionInfoPopover({ session }: { session: TraceSession }) {
  const [open, setOpen] = useState(false)
  const { meta } = session
  const hasDetails =
    meta.workdir || meta.provider || meta.approval || meta.sandbox || meta.reasoningEffort

  if (!hasDetails) return null

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="ml-1 inline-flex items-center text-muted-foreground hover:text-foreground"
        title="Session 详情"
      >
        <Info className="h-3 w-3" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full z-50 mt-1 min-w-[200px] rounded-md border border-border bg-popover p-2 text-[10px] text-popover-foreground shadow-md">
            <div className="space-y-1">
              {meta.contextId && (
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Context ID:</span>
                  <span className="truncate font-mono">{meta.contextId.slice(0, 12)}...</span>
                </div>
              )}
              {meta.workdir && (
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Workdir:</span>
                  <span className="truncate font-mono max-w-[150px]">{meta.workdir}</span>
                </div>
              )}
              {meta.provider && (
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Provider:</span>
                  <span>{meta.provider}</span>
                </div>
              )}
              {meta.approval && (
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Approval:</span>
                  <span>{meta.approval}</span>
                </div>
              )}
              {meta.sandbox && (
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Sandbox:</span>
                  <span>{meta.sandbox}</span>
                </div>
              )}
              {meta.reasoningEffort && (
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Reasoning:</span>
                  <span>{meta.reasoningEffort}</span>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

/** Session 追踪块 */
function SessionTraceBlock({ session, index }: { session: TraceSession; index: number }) {
  return (
    <div className="mb-3">
      <div className="mb-0.5 flex items-center text-[11px] text-muted-foreground">
        <span>
          Session {index + 1}
          {session.meta.model && <span className="ml-1">— {session.meta.model}</span>}
        </span>
        <SessionInfoPopover session={session} />
      </div>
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
