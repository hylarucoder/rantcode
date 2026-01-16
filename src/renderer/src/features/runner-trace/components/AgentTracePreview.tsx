import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { useActiveVaultId } from '@/hooks/useActiveVault'
import type { TraceSession } from '@shared/types/trace'
import { useAutoScrollBottom } from '@/hooks/useAutoScroll'
import { FS_BASE_KEYS } from '@shared/constants'
import { orpc } from '@/lib/orpcQuery'
import { getErrorMessage } from '@shared/utils/errorLike'

import { TraceEventItem } from './TraceEventItem'

const SCROLL_THRESHOLD = 48

export default function AgentTracePreview() {
  const vaultId = useActiveVaultId()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sessions, setSessions] = useState<TraceSession[]>([])
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const [stickToBottom, setStickToBottom] = useState(true)

  useEffect(() => {
    async function load(): Promise<void> {
      if (!vaultId) return
      setLoading(true)
      setError(null)
      try {
        // 调用 main 进程解析好的 trace 数据
        const parsed = await (
          orpc.trace.readParsed as {
            call: (o: { base?: string; path: string; vaultId?: string }) => Promise<TraceSession[]>
          }
        ).call({
          base: FS_BASE_KEYS.VAULT_ROOT,
          path: 'conversation.log',
          vaultId
        })
        setSessions(parsed)
      } catch (err) {
        const msg = getErrorMessage(err)
        setError(msg || 'Failed to load conversation.log')
        setSessions([])
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [vaultId])

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return

    const onScroll = () => {
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - SCROLL_THRESHOLD
      setStickToBottom(atBottom)
    }

    el.addEventListener('scroll', onScroll, { passive: true })
    onScroll()

    return () => el.removeEventListener('scroll', onScroll)
  }, [])

  const totalEvents = useMemo(
    () => sessions.reduce((acc, s) => acc + s.events.length, 0),
    [sessions]
  )

  useAutoScrollBottom(scrollRef, !loading && stickToBottom, [totalEvents])

  const getSessionKey = useCallback(
    (session: TraceSession) =>
      session.meta.contextId ??
      session.meta.parentSessionId ??
      `${session.meta.model ?? 'session'}-${session.events.length}`,
    []
  )

  return (
    <div className="flex h-64 min-h-0 flex-1 flex-col border border-border/60 bg-background/60">
      {error && (
        <div className="border-b border-red-500/30 bg-red-50/20 p-1.5 text-[12px] text-red-700">
          {error}
        </div>
      )}
      <div ref={scrollRef} className="flex-1 overflow-auto p-1.5">
        {sessions.map((s, idx) => {
          const sessionKey = getSessionKey(s)
          return (
            <div key={sessionKey} className="mb-3">
              <div className="mb-0.5 text-[11px] text-muted-foreground">
                Session {idx + 1} — {s.meta.model || 'model'}
              </div>
              {s.events.map((ev, i) => (
                <TraceEventItem key={`${sessionKey}-${i}`} ev={ev} />
              ))}
            </div>
          )
        })}
        {!loading && sessions.length === 0 && !error && (
          <div className="text-[12px] text-muted-foreground">No events parsed.</div>
        )}
      </div>
    </div>
  )
}
