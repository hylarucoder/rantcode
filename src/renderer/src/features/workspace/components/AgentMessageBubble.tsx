import { useEffect, useState } from 'react'
import { Claude } from '@lobehub/icons'
import { useThemeMode } from '@/shared/hooks/use-theme-mode'
import { renderMarkdownToHtml } from '@/lib/markdown'
import { MarkdownContent } from '@/components/MarkdownContent'
import { ExecAgentTrace } from '@/features/runner-trace'
import { CopyButton } from '@/components/ui/copy-button'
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

export function AgentMessageBubble({
  msg,
  vaultId,
  sessionId,
  timestamp
}: AgentMessageBubbleProps) {
  const [renderedHtml, setRenderedHtml] = useState<string | null>(null)
  const themeMode = useThemeMode()
  const trimmedOutput = (msg.output ?? '').trim()
  const [elapsedSeconds, setElapsedSeconds] = useState<number | null>(() => {
    if (!msg.startedAt) return null
    const diff = Math.floor((Date.now() - msg.startedAt) / 1000)
    return diff >= 0 ? diff : 0
  })

  // 判断是否正在运行
  const isRunning = msg.status === 'running'

  // 按需加载日志（非 running 状态时自动加载）
  const { logs: loadedLogs } = useMessageLogs({
    vaultId,
    sessionId,
    traceId: msg.traceId,
    autoLoad: !isRunning // 非 running 时自动加载
  })

  // 决定使用哪些日志：
  // - running 状态：使用 msg.logs（实时流式日志）
  // - 其他状态：优先使用已加载的日志，否则回退到 msg.logs
  const displayLogs: LogEntry[] = isRunning
    ? (msg.logs ?? [])
    : loadedLogs.length > 0
      ? loadedLogs
      : (msg.logs ?? [])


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

  const displayHtml = trimmedOutput ? renderedHtml : null
  const textToCopy = msg.output || msg.content || ''

  const runnerLabel =
    RUNNER_UI_LIST.find((a) => a.value === msg.runner)?.label || msg.runner || 'Runner'
  const isClaudeRunner =
    typeof msg.runner === 'string' ? msg.runner.startsWith('claude-code') : false

  return (
    <div className="flex justify-start group">
      <div className="flex flex-col items-start gap-0.5 min-w-0 w-full">
        <div className="flex items-center gap-1.5 min-w-0 w-full">
          <div className="w-full rounded-xl border border-border/70 bg-card px-3 py-1.5 text-sm text-card-foreground min-w-0">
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
              <ExecAgentTrace logs={displayLogs} />
            </div>
            {displayHtml && (
              <MarkdownContent
                html={displayHtml}
                themeMode={themeMode}
                className="mt-2 max-h-96 overflow-auto rounded-md bg-muted/30 p-2 text-xs"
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
          <CopyButton text={textToCopy} title="复制消息" className="self-start mt-1" />
        </div>
        <MessageTimestamp
          timestamp={timestamp}
          vaultId={vaultId}
          className="ml-1"
        />
      </div>
    </div>
  )
}
