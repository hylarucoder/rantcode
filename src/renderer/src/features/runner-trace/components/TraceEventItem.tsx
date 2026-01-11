import { useState, useMemo } from 'react'
import {
  AlertTriangle,
  CalendarClock,
  ChevronDown,
  ChevronRight,
  Circle,
  CircleCheck,
  CircleDot,
  CircleX,
  FileDiff,
  FileText,
  MessageSquare,
  Puzzle,
  Search,
  Terminal
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { TerminalBlock } from '@/components/ui/terminal-block'
import { type TraceEvent, type ToolCallData, type TodoItem } from '@/lib/logParsers'
import { humanizeDuration } from '@shared/utils/humanize'

export function CollapsibleText({ text, lines = 50 }: { text: string; lines?: number }) {
  const [open, setOpen] = useState(false)
  const content = useMemo(() => text ?? '', [text])
  const showToggle = useMemo(
    () => (content ? content.split('\n').length > lines : false),
    [content, lines]
  )
  if (!content) return null
  const shown = open ? content : content.split('\n').slice(0, lines).join('\n')
  return (
    <div className="whitespace-pre-wrap font-mono text-[12px] leading-snug">
      <div>{shown}</div>
      {showToggle && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="mt-1 text-[11px] text-primary hover:underline"
        >
          {open ? '收起' : '展开更多'}
        </button>
      )}
    </div>
  )
}

function Badge({ children, className = '' }: { children: string; className?: string }) {
  return (
    <span className={cn('inline-flex items-center rounded px-1 py-0.5 text-[10px]', className)}>
      {children}
    </span>
  )
}

/** 解析和渲染工具错误内容 */
function ToolErrorContent({ text }: { text: string }) {
  // 检测 <tool_use_error>...</tool_use_error> 格式
  const errorMatch = text.match(/<tool_use_error>([\s\S]*?)<\/tool_use_error>/)

  if (errorMatch) {
    const errorMessage = errorMatch[1].trim()
    return (
      <div className="flex items-start gap-2 rounded-md border border-red-500/50 bg-red-100 dark:bg-red-950/30 px-2.5 py-2">
        <AlertTriangle className="h-4 w-4 flex-shrink-0 text-red-500 dark:text-red-400 mt-0.5" />
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-medium text-red-600 dark:text-red-400 mb-0.5">Tool Error</div>
          <div className="text-[12px] text-red-700 dark:text-red-300 leading-relaxed">{errorMessage}</div>
        </div>
      </div>
    )
  }

  // 如果不是错误格式，使用默认的可折叠文本
  return <CollapsibleText text={text} />
}

/** 渲染 TodoWrite 工具的结构化数据 */
function TodoWriteRenderer({ data }: { data: Extract<ToolCallData, { kind: 'todo_write' }> }) {
  const statusIcon = (status: TodoItem['status']) => {
    switch (status) {
      case 'completed':
        return <CircleCheck className="h-3 w-3 text-emerald-500" />
      case 'in_progress':
        return <CircleDot className="h-3 w-3 text-blue-500" />
      case 'cancelled':
        return <CircleX className="h-3 w-3 text-muted-foreground" />
      default:
        return <Circle className="h-3 w-3 text-muted-foreground" />
    }
  }

  return (
    <div className="space-y-1">
      {data.merge !== undefined && (
        <div className="text-[10px] text-muted-foreground">
          merge: {data.merge ? 'true' : 'false'}
        </div>
      )}
      {data.todos.map((todo, i) => (
        <div key={todo.id ?? i} className="flex items-start gap-1.5">
          {statusIcon(todo.status)}
          <span
            className={cn(
              'text-[11px]',
              todo.status === 'completed' && 'text-muted-foreground line-through',
              todo.status === 'cancelled' && 'text-muted-foreground line-through'
            )}
          >
            {todo.content}
          </span>
        </div>
      ))}
    </div>
  )
}

/** 渲染文件操作工具的简洁显示 */
function FileOpRenderer({ data }: { data: ToolCallData }) {
  switch (data.kind) {
    case 'read':
      return (
        <div className="flex items-center gap-1.5 text-[11px]">
          <FileText className="h-3 w-3 text-muted-foreground" />
          <span className="font-mono truncate">{data.filePath}</span>
          {(data.offset || data.limit) && (
            <span className="text-muted-foreground">
              ({data.offset ?? 0}:{data.limit ?? '∞'})
            </span>
          )}
        </div>
      )
    case 'edit':
      return (
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-[11px]">
            <FileText className="h-3 w-3 text-muted-foreground" />
            <span className="font-mono truncate">{data.filePath}</span>
          </div>
          {data.oldString && (
            <CollapsibleText text={`- ${data.oldString}\n+ ${data.newString ?? ''}`} lines={6} />
          )}
        </div>
      )
    case 'glob':
      return (
        <div className="flex items-center gap-1.5 text-[11px]">
          <Search className="h-3 w-3 text-muted-foreground" />
          <span className="font-mono">{data.pattern}</span>
        </div>
      )
    case 'grep':
      return (
        <div className="flex items-center gap-1.5 text-[11px]">
          <Search className="h-3 w-3 text-muted-foreground" />
          <span className="font-mono">{data.pattern}</span>
          {data.path && <span className="text-muted-foreground">in {data.path}</span>}
        </div>
      )
    case 'bash':
      return (
        <div className="flex items-center gap-1.5 text-[11px]">
          <Terminal className="h-3 w-3 text-muted-foreground" />
          <span className="font-mono truncate">{data.command}</span>
        </div>
      )
    default:
      return null
  }
}

/** 可折叠的工具调用参数 */
function CollapsibleToolArgs({ argsText, data }: { argsText: string; data?: ToolCallData }) {
  const [open, setOpen] = useState(false)

  // 如果有结构化数据，优先使用语义化渲染
  if (data) {
    if (data.kind === 'todo_write') {
      return <TodoWriteRenderer data={data} />
    }
    if (data.kind !== 'generic') {
      return <FileOpRenderer data={data} />
    }
  }

  // 对于 generic 或无结构化数据的情况，显示可折叠的 JSON
  const lines = argsText.split('\n').length
  const isLong = lines > 8 || argsText.length > 400

  if (!isLong) {
    return (
      <div className="whitespace-pre-wrap font-mono text-[11px] leading-snug opacity-80">
        {argsText}
      </div>
    )
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1 text-[10px] text-primary hover:underline"
      >
        {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        {open ? '收起参数' : `展开参数 (${lines} 行)`}
      </button>
      {open && (
        <div className="mt-1 whitespace-pre-wrap font-mono text-[11px] leading-snug opacity-80">
          {argsText}
        </div>
      )}
    </div>
  )
}

export function TraceEventItem({ ev, useHumanizeDuration = false }: { ev: TraceEvent; useHumanizeDuration?: boolean }) {
  const formatDuration = (ms: number) => useHumanizeDuration ? humanizeDuration(ms) : `${ms}ms`

  switch (ev.type) {
    case 'session_start':
      return (
        <div className="mb-1 flex items-center gap-1 text-[11px] text-muted-foreground">
          <CalendarClock className="h-3 w-3" />
          <span>Session</span>
          {ev.meta.parentSessionId && <Badge className="bg-blue-500/20">resumed</Badge>}
          {ev.meta.model && <Badge className="bg-accent/40">{ev.meta.model}</Badge>}
          {ev.meta.contextId && <span className="truncate">{ev.meta.contextId}</span>}
        </div>
      )
    case 'user':
      return (
        <div className="mb-1 rounded-md border border-border/60 bg-muted/20 p-1.5">
          <div className="mb-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
            <MessageSquare className="h-3 w-3" />
            <span>User</span>
          </div>
          <div className="whitespace-pre-wrap text-[12px] leading-relaxed">{ev.text}</div>
        </div>
      )
    case 'assistant':
      return (
        <div className="mb-1 rounded-md border border-border/60 bg-background p-1.5">
          <div className="mb-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
            <MessageSquare className="h-3 w-3" />
            <span>Assistant</span>
          </div>
          <div className="whitespace-pre-wrap text-[12px] leading-relaxed">{ev.text}</div>
        </div>
      )
    case 'note':
      return (
        <div className="mb-1 rounded-md border border-yellow-500/40 bg-yellow-50/10 p-1.5">
          <div className="mb-0.5 text-[11px] text-yellow-700/80">Note ({ev.channel})</div>
          <CollapsibleText text={ev.text} lines={18} />
        </div>
      )
    case 'exec_call':
      return (
        <div className="mb-1">
          <TerminalBlock
            command={ev.command}
            content=""
            showCopy={false}
          />
          {ev.workdir && (
            <div className="mt-0.5 text-[10px] text-muted-foreground truncate">
              in {ev.workdir}
            </div>
          )}
        </div>
      )
    case 'exec_result':
      return (
        <div className="mb-1">
          <div className="mb-0.5 flex items-center gap-1 text-[11px]">
            <Badge className={ev.ok ? 'bg-emerald-500/20' : 'bg-red-500/20'}>
              {ev.ok ? 'OK' : 'FAIL'}
            </Badge>
            {typeof ev.durationMs === 'number' && (
              <span className="text-muted-foreground">{formatDuration(ev.durationMs)}</span>
            )}
          </div>
          {ev.text && (
            <TerminalBlock
              content={ev.text}
              maxHeight={200}
              className={cn(
                'mt-1',
                !ev.ok && 'border-red-500/40'
              )}
            />
          )}
        </div>
      )
    case 'tool_call':
      return (
        <div className="mb-1 rounded-md border border-border/60 bg-muted/10 p-1.5">
          <div className="mb-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
            <Puzzle className="h-3 w-3" />
            <span>tool</span>
            <Badge className="bg-accent/40">{ev.name}</Badge>
          </div>
          {ev.argsText && <CollapsibleToolArgs argsText={ev.argsText} data={ev.data} />}
        </div>
      )
    case 'tool_result': {
      // 检测内容是否包含 <tool_use_error>，用于覆盖 ev.ok 的显示逻辑
      const hasToolError = ev.text?.includes('<tool_use_error>')
      const isActuallyOk = ev.ok && !hasToolError
      // 只有 exit code 失败才显示 Badge（tool_use_error 已有专门的错误渲染）
      const showExitBadge = !ev.ok && !hasToolError
      return (
        <div
          className={cn(
            'mb-1',
            // tool_use_error 有自己的样式，不需要外层边框
            !hasToolError && 'rounded-md border p-1.5',
            !hasToolError && (isActuallyOk ? 'border-emerald-500/40' : 'border-red-500/40')
          )}
        >
          {showExitBadge && (
            <div className="mb-0.5 flex items-center gap-1 text-[11px]">
              <Badge className="bg-red-500/20">
                {`Exit ${ev.code ?? '?'}`}
              </Badge>
              {typeof ev.durationMs === 'number' && (
                <span className="text-muted-foreground">{formatDuration(ev.durationMs)}</span>
              )}
            </div>
          )}
          {ev.text && <ToolErrorContent text={ev.text} />}
        </div>
      )
    }
    case 'patch':
      return (
        <div className="mb-1 rounded-md border border-sky-500/40 p-1.5">
          <div className="mb-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
            <FileDiff className="h-3 w-3" />
            <span>patch</span>
            <Badge className="bg-sky-500/20">{ev.header}</Badge>
          </div>
          <CollapsibleText text={ev.diff} />
        </div>
      )
    case 'plan_update':
      return (
        <div className="mb-1 rounded-md border border-border/60 bg-muted/10 p-1.5">
          <div className="mb-0.5 text-[11px] text-muted-foreground">Plan update</div>
          <div className="whitespace-pre-wrap font-mono text-[12px] leading-snug">{ev.text}</div>
        </div>
      )
    case 'stats':
      return <div className="mb-1 text-[11px] text-muted-foreground">tokens used: {ev.value}</div>
    case 'truncated':
      return <div className="mb-1 text-[11px] text-muted-foreground">{ev.reason}</div>
    case 'unknown':
      return (
        <div className="mb-1 whitespace-pre-wrap font-mono text-[12px] leading-snug opacity-60">
          {ev.raw}
        </div>
      )
    default:
      return null
  }
}
