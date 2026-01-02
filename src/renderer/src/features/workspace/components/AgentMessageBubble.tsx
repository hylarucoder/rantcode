import { memo, useEffect, useRef, useState, useMemo } from 'react'
import { Copy, Check } from 'lucide-react'
import { Claude } from '@lobehub/icons'
import { cn } from '@/lib/utils'
import { useThemeMode } from '@/shared/hooks/use-theme-mode'
import { renderMarkdownToHtml } from '@/lib/markdown'
import { MarkdownContent } from '@/components/MarkdownContent'
import { ExecAgentTrace } from '@/features/runner-trace'
import { useAutoScrollBottom } from '@/shared/hooks/useAutoScroll'
import { useCopyToClipboard } from '@/hooks/useCopyToClipboard'
import type { Message, LogEntry } from '@/features/workspace/types'
import { RUNNER_UI_LIST } from '@shared/runners'
import { useMessageLogs } from '../hooks/useMessageLogs'
import { MessageTimestamp } from './MessageTimestamp'

interface AgentMessageBubbleProps {
  msg: Message
  vaultId: string
  sessionId: string
  timestamp?: number
}

export const AgentMessageBubble = memo(function AgentMessageBubble({
  msg,
  vaultId,
  sessionId,
  timestamp
}: AgentMessageBubbleProps) {
  const [renderedHtml, setRenderedHtml] = useState<string | null>(null)
  const themeMode = useThemeMode()
  const [logTab, setLogTab] = useState<'exec' | 'trace'>('trace')
  const execScrollRef = useRef<HTMLDivElement | null>(null)
  const trimmedOutput = (msg.output ?? '').trim()
  const [elapsedSeconds, setElapsedSeconds] = useState<number | null>(() => {
    if (!msg.startedAt) return null
    const diff = Math.floor((Date.now() - msg.startedAt) / 1000)
    return diff >= 0 ? diff : 0
  })

  // 按需加载日志（仅在非 running 状态时从后端加载）
  const {
    logs: loadedLogs,
    loading: logsLoading,
    load: loadLogs,
    hasMore,
    loadMore
  } = useMessageLogs({
    vaultId,
    sessionId,
    traceId: msg.traceId,
    autoLoad: false // 手动触发加载
  })

  // 决定使用哪些日志：
  // - running 状态：使用 msg.logs（实时流式日志）
  // - 其他状态：优先使用已加载的日志，否则回退到 msg.logs
  const isRunning = msg.status === 'running'
  const displayLogs: LogEntry[] = isRunning
    ? (msg.logs ?? [])
    : loadedLogs.length > 0
      ? loadedLogs
      : (msg.logs ?? [])
  const hasLogs = displayLogs.length > 0 || (msg.logMeta?.count ?? 0) > 0

  // 当切换到执行日志 tab 且不是 running 状态时，加载日志
  useEffect(() => {
    if (logTab === 'exec' && !isRunning && loadedLogs.length === 0 && msg.traceId) {
      void loadLogs()
    }
  }, [logTab, isRunning, loadedLogs.length, msg.traceId, loadLogs])

  // 防抖渲染 markdown，避免流式输出时频繁渲染
  // running 状态时延迟 300ms，其他状态立即渲染
  useEffect(() => {
    if (!trimmedOutput) {
      setRenderedHtml(null)
      return
    }
    let cancelled = false
    const delay = isRunning ? 300 : 0

    const timerId = setTimeout(() => {
      renderMarkdownToHtml(trimmedOutput, themeMode)
        .then((html) => {
          if (!cancelled) setRenderedHtml(html)
        })
        .catch(() => {
          if (!cancelled) setRenderedHtml(null)
        })
    }, delay)

    return () => {
      cancelled = true
      clearTimeout(timerId)
    }
  }, [trimmedOutput, themeMode, isRunning])

  useEffect(() => {
    if (!msg.startedAt) {
      setElapsedSeconds(null)
      return
    }

    const compute = () => {
      const diff = Math.floor((Date.now() - msg.startedAt!) / 1000)
      setElapsedSeconds(diff >= 0 ? diff : 0)
    }

    compute()

    if (msg.status !== 'running') {
      return
    }

    const id = window.setInterval(compute, 1000)
    return () => window.clearInterval(id)
  }, [msg.status, msg.startedAt])

  useAutoScrollBottom(execScrollRef, logTab === 'exec', [displayLogs.length, logTab])

  const displayHtml = trimmedOutput ? renderedHtml : null
  const { copied, copy } = useCopyToClipboard()

  const runnerLabel =
    RUNNER_UI_LIST.find((a) => a.value === msg.runner)?.label || msg.runner || 'Runner'
  const isClaudeRunner =
    typeof msg.runner === 'string' ? msg.runner.startsWith('claude-code') : false

  const handleCopy = () => {
    const textToCopy = msg.output || msg.content || ''
    void copy(textToCopy)
  }

  return (
    <div className="flex justify-start group">
      <div className="flex flex-col items-start gap-0.5 min-w-0 w-full">
        <div className="flex items-center gap-1.5 min-w-0">
          <div className="rounded-xl border border-border/70 bg-card px-3 py-1.5 text-sm text-card-foreground min-w-0">
            <div className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {isClaudeRunner && <Claude className="h-3 w-3 text-primary" />}
              <span>{runnerLabel}</span>
              {msg.contextId && (
                <span className="ml-1 font-mono text-[10px] opacity-70">
                  ({msg.contextId.slice(0, 8)})
                </span>
              )}
              {msg.status === 'running' && (
                <span className="ml-2 text-[11px] font-normal">
                  执行中…
                  {typeof elapsedSeconds === 'number' && (
                    <span className="ml-1 opacity-80">（{elapsedSeconds}s）</span>
                  )}
                </span>
              )}
              {msg.status === 'success' && (
                <span className="ml-2 text-[11px] font-normal text-emerald-400">完成</span>
              )}
              {msg.status === 'error' && (
                <span className="ml-2 text-[11px] font-normal text-red-400">失败</span>
              )}
            </div>
            <div className="mt-1.5 border-t border-border/50 pt-1.5">
              <div className="mb-1 flex items-center gap-2 text-[11px] font-semibold uppercase text-muted-foreground">
                <div className="inline-flex gap-1">
                  <button
                    type="button"
                    onClick={() => setLogTab('exec')}
                    className={cn(
                      'rounded px-1.5 py-0.5 text-[11px]',
                      logTab === 'exec'
                        ? 'bg-accent text-accent-foreground'
                        : 'text-muted-foreground hover:bg-accent/40'
                    )}
                  >
                    执行日志
                  </button>
                  <button
                    type="button"
                    onClick={() => setLogTab('trace')}
                    className={cn(
                      'rounded px-1.5 py-0.5 text-[11px]',
                      logTab === 'trace'
                        ? 'bg-accent text-accent-foreground'
                        : 'text-muted-foreground hover:bg-accent/40'
                    )}
                  >
                    会话日志
                  </button>
                </div>
              </div>
              {logTab === 'exec' ? (
                <div
                  ref={execScrollRef}
                  className="max-h-64 space-y-1 overflow-auto text-[11px] font-mono"
                >
                  {logsLoading && displayLogs.length === 0 ? (
                    <span className="text-[11px] text-muted-foreground">加载日志中...</span>
                  ) : hasLogs ? (
                    <>
                      {displayLogs.map((log) => (
                        <pre
                          key={log.id}
                          className={cn(
                            'whitespace-pre-wrap rounded-md bg-background/80 px-2 py-1',
                            log.stream === 'stderr' ? 'text-red-300' : 'text-foreground'
                          )}
                        >
                          <span className="mr-2 opacity-70">[{log.stream}]</span>
                          {log.text}
                        </pre>
                      ))}
                      {hasMore && (
                        <button
                          type="button"
                          onClick={() => void loadMore()}
                          disabled={logsLoading}
                          className="text-[11px] text-primary hover:underline disabled:opacity-50"
                        >
                          {logsLoading ? '加载中...' : '加载更多'}
                        </button>
                      )}
                    </>
                  ) : (
                    <span className="text-[11px] text-muted-foreground">No exec logs.</span>
                  )}
                </div>
              ) : isRunning ? (
                <div className="text-[11px] text-muted-foreground">
                  运行中暂不解析会话日志，可切换到执行日志查看。
                </div>
              ) : (
                <ExecAgentTrace logs={displayLogs} />
              )}
            </div>
            {displayHtml && (
              <MarkdownContent
                html={displayHtml}
                themeMode={themeMode}
                className="mt-2 max-h-96 overflow-auto text-xs"
                flexMode={true}
              />
            )}
            {!displayHtml && trimmedOutput && (
              <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap rounded-md bg-muted/40 p-2 text-xs font-mono">
                {trimmedOutput}
              </pre>
            )}
            {msg.errorMessage && <p className="mt-2 text-xs text-red-400">{msg.errorMessage}</p>}
          </div>
          {/* 复制按钮 - hover 时显示 */}
          <button
            type="button"
            onClick={handleCopy}
            className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-muted self-start mt-1"
            title="复制消息"
          >
            {copied ? (
              <Check className="size-3 text-green-500" />
            ) : (
              <Copy className="size-3 text-muted-foreground" />
            )}
          </button>
        </div>
        <MessageTimestamp
          timestamp={timestamp}
          vaultId={vaultId}
          className="ml-1"
        />
      </div>
    </div>
  )
})
