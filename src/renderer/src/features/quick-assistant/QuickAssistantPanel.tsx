import { useEffect, useMemo, useState, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { MessageSquare, FolderOpen, Plus, GripVertical, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from '@/components/ui/dropdown-menu'
import { MessageList } from '@/features/workspace/components/MessageList'
import { Composer } from '@/features/workspace/components/Composer'
import { AgentMessageBubble } from '@/features/workspace/components/AgentMessageBubble'
import { UserMessageBubble } from '@/features/workspace/components/UserMessageBubble'
import { AssistantMessageBubble } from '@/features/workspace/components/AssistantMessageBubble'
import { useQuickAssistantStore } from './state/assistantStore'
import { useVaults, VaultProvider } from '@/app/providers'
import { humanizeDuration } from '@shared/utils/humanize'
import { useVaultChat } from '@/features/workspace/hooks/useVaultChat'
import { useAgentRunner } from '@/features/workspace/hooks/useAgentRunner'
import { useSfx } from '@/shared/hooks/useSfx'
import { playAudioFx } from '@/lib/audioFx'
import { toast } from 'sonner'
import { getPresetAgent, buildAgentPrompt } from '@shared/agents'
import { useClaudeTokensQuery } from '@/features/settings/api/runnersHooks'
import { cn } from '@/lib/utils'
import type { Message, Session } from '@/features/workspace/types'
import type { RunnerEvent, RunnerRunOptions } from '@shared/types/webui'
import type { Runner } from '@shared/runners'

/**
 * 获取 runner 对应的 token key
 * 返回 null 表示该 runner 不需要检查 token
 */
function getTokenKeyForRunner(runner: Runner): 'official' | 'kimi' | 'glm' | 'minimax' | null {
  switch (runner) {
    case 'claude-code-glm':
      return 'glm'
    case 'claude-code-kimi':
    case 'kimi-cli':
      return 'kimi'
    case 'claude-code-minimax':
      return 'minimax'
    case 'claude-code':
      return 'official'
    case 'codex':
      return null
    default:
      return null
  }
}

/** 获取 runner 对应的设置页面路由参数 */
function getSettingsRouteForRunner(runner: Runner): string {
  switch (runner) {
    case 'claude-code-glm':
      return '/settings?agents=glm'
    case 'claude-code-kimi':
    case 'kimi-cli':
      return '/settings?agents=kimi'
    case 'claude-code-minimax':
      return '/settings?agents=minimax'
    case 'claude-code':
      return '/settings?agents=claude'
    case 'codex':
      return '/settings?agents=codex'
    default:
      return '/settings'
  }
}

/**
 * 从消息中提取时间戳
 */
function getMessageTimestamp(msg: Message): number | undefined {
  if (msg.createdAt) return msg.createdAt
  if (msg.startedAt) return msg.startedAt
  const match = msg.id.match(/-(\d{13})$/)
  if (match) return parseInt(match[1], 10)
  return undefined
}

const MIN_PANEL_WIDTH = 320
const MAX_PANEL_WIDTH = 800

/**
 * QuickAssistantPanel - 全局对话面板（挤压式）
 *
 * 从右侧挤压主内容区域的对话面板
 * 支持选择项目、管理会话、发送消息、拖拽调整宽度
 */
export function QuickAssistantPanel() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const {
    isOpen,
    close,
    selectedProjectId,
    setSelectedProjectId,
    panelWidth,
    setPanelWidth,
    referenceFilePath,
    clearReferenceFilePath,
    initialPrompt,
    clearInitialPrompt
  } = useQuickAssistantStore()
  const { vaults: projects } = useVaults()

  // 拖拽调整宽度
  const panelRef = useRef<HTMLDivElement>(null)
  const isDragging = useRef(false)
  const startX = useRef(0)
  const startWidth = useRef(panelWidth)

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault()
      isDragging.current = true
      startX.current = e.clientX
      startWidth.current = panelWidth
      document.body.style.cursor = 'col-resize'
      document.body.style.userSelect = 'none'
    },
    [panelWidth]
  )

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging.current) return
      const delta = startX.current - e.clientX
      const newWidth = Math.max(
        MIN_PANEL_WIDTH,
        Math.min(MAX_PANEL_WIDTH, startWidth.current + delta)
      )
      setPanelWidth(newWidth)
    }

    const handleMouseUp = () => {
      if (isDragging.current) {
        isDragging.current = false
        document.body.style.cursor = ''
        document.body.style.userSelect = ''
      }
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [setPanelWidth])

  // 当前选中的项目
  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) ?? null,
    [projects, selectedProjectId]
  )

  // 如果没有选中项目但有项目列表，自动选择第一个
  useEffect(() => {
    if (!selectedProjectId && projects.length > 0) {
      setSelectedProjectId(projects[0].id)
    }
  }, [selectedProjectId, projects, setSelectedProjectId])

  if (!isOpen) return null

  // 如果没有项目，显示空状态
  if (!selectedProject) {
    return (
      <div
        ref={panelRef}
        style={{ width: panelWidth }}
        className={cn(
          'relative flex h-full flex-col border-l bg-background',
          'animate-in slide-in-from-right-full duration-300'
        )}
      >
        {/* 拖拽手柄 */}
        <div
          className="absolute left-0 top-0 z-10 flex h-full w-1 cursor-col-resize items-center justify-center hover:bg-primary/20 active:bg-primary/30"
          onMouseDown={handleMouseDown}
        >
          <GripVertical className="h-4 w-4 text-muted-foreground/30" />
        </div>
        {/* Header */}
        <div className="flex items-center justify-between border-b px-3 py-2">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium">{t('globalChat.title', '对话')}</span>
          </div>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={close}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        {/* Empty state */}
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center px-4">
          <FolderOpen className="h-12 w-12 text-muted-foreground/50" />
          <div className="space-y-1">
            <p className="text-sm font-medium">{t('globalChat.noProject', '没有可用的项目')}</p>
            <p className="text-xs text-muted-foreground">
              {t('globalChat.addProjectHint', '请先添加一个项目')}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => void navigate('/')}>
            {t('globalChat.goToProjects', '前往项目列表')}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div
      ref={panelRef}
      style={{ width: panelWidth }}
      className={cn(
        'relative flex h-full shrink-0 flex-col border-l bg-background',
        'animate-in slide-in-from-right-full duration-300'
      )}
    >
      {/* 拖拽手柄 */}
      <div
        className="absolute left-0 top-0 z-10 flex h-full w-1 cursor-col-resize items-center justify-center hover:bg-primary/20 active:bg-primary/30"
        onMouseDown={handleMouseDown}
      >
        <GripVertical className="h-4 w-4 text-muted-foreground/30 opacity-0 hover:opacity-100" />
      </div>
      <VaultProvider key={selectedProject.id} vaultId={selectedProject.id}>
        <QuickAssistantContent
          project={selectedProject}
          onClose={close}
          referenceFilePath={referenceFilePath}
          onReferenceConsumed={clearReferenceFilePath}
          initialPrompt={initialPrompt}
          onInitialPromptConsumed={clearInitialPrompt}
        />
      </VaultProvider>
    </div>
  )
}

interface QuickAssistantContentProps {
  project: { id: string; name?: string; repoPath: string }
  onClose: () => void
  /** 引用的文件路径，用于预填输入框 */
  referenceFilePath?: string | null
  /** 引用被消费后的回调（用于清除引用） */
  onReferenceConsumed?: () => void
  /** 初始提示词，用于预填完整的提示词内容 */
  initialPrompt?: string | null
  /** 初始提示词被消费后的回调 */
  onInitialPromptConsumed?: () => void
}

function QuickAssistantContent({
  project,
  onClose,
  referenceFilePath,
  onReferenceConsumed,
  initialPrompt,
  onInitialPromptConsumed
}: QuickAssistantContentProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()

  const chat = useVaultChat(project.id)
  const sessions = chat.sessions
  const loaded = chat.loaded
  const activeSessionId = chat.activeSessionId ?? sessions[0]?.id ?? null

  // 确保项目状态存在
  useEffect(() => {
    if (!project.id) return
    chat.ensure(project.id)
  }, [project.id, chat])

  // 如果没有 session，自动创建一个
  useEffect(() => {
    if (loaded && sessions.length === 0 && project.id) {
      const defaultSession: Session = {
        id: `session-${Date.now()}`,
        title: 'New Session',
        messages: [
          {
            id: 'welcome',
            role: 'assistant',
            content: t('globalChat.welcome', '你可以询问关于这个项目的任何问题。')
          }
        ]
      }
      void chat.addSession(defaultSession)
    }
  }, [loaded, sessions.length, project.id, chat, t])

  const [input, setInput] = useState('')
  const [runner, setRunner] = useState<NonNullable<RunnerRunOptions['runner']>>('claude-code-glm')
  const [agentId] = useState('general')
  const [runningTraceId, setRunningTraceId] = useState<string | null>(null)

  // 当有引用文件路径时，预填到输入框
  useEffect(() => {
    if (referenceFilePath && loaded) {
      // 格式：@.rantnote/task/xxx.mdx 关于这个任务...
      const reference = `@.rantnote/${referenceFilePath} `
      setInput(reference)
      // 消费引用，避免重复预填
      onReferenceConsumed?.()
    }
  }, [referenceFilePath, loaded, onReferenceConsumed])

  // 当有初始提示词时，预填到输入框
  useEffect(() => {
    if (initialPrompt && loaded) {
      setInput(initialPrompt)
      // 消费提示词，避免重复预填
      onInitialPromptConsumed?.()
    }
  }, [initialPrompt, loaded, onInitialPromptConsumed])

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) ?? sessions[0],
    [sessions, activeSessionId]
  )
  const messages = activeSession?.messages ?? []

  const { run, subscribe, cancel } = useAgentRunner()
  const { play: playSfx } = useSfx()

  // 获取 tokens 用于检查 API key 是否已配置
  const tokensQuery = useClaudeTokensQuery()
  const tokens = tokensQuery.data ?? {}

  const tokenKey = getTokenKeyForRunner(runner)
  const runnerConfigured = !tokenKey || !!tokens[tokenKey]

  const handleSend = async () => {
    if (runningTraceId || !project) return
    const value = input.trim()
    if (!value) return
    const targetSessionId = activeSession?.id ?? sessions[0]?.id
    if (!targetSessionId) return

    // 检查当前 runner 是否需要 API key
    const tokenKey = getTokenKeyForRunner(runner)
    if (tokenKey && !tokens[tokenKey]) {
      const settingsRoute = getSettingsRouteForRunner(runner)
      toast.error(t('globalChat.noApiKey', '请先配置 API Key'), {
        description: t('globalChat.noApiKeyDesc', '当前选择的 Runner 需要配置 API Key'),
        action: {
          label: t('globalChat.goToSettings', '去设置'),
          onClick: () => void navigate(settingsRoute)
        }
      })
      return
    }

    const userMsg: Message = { id: `user-${Date.now()}`, role: 'user', content: value }
    const traceId =
      typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `codex-${Date.now()}`
    const assistantMsg: Message = {
      id: `assistant-${traceId}`,
      role: 'assistant',
      content: '',
      traceId,
      status: 'running',
      logs: [],
      output: '',
      startedAt: Date.now(),
      runner
    }

    await chat.appendMessages(targetSessionId, [userMsg, assistantMsg])
    playAudioFx('start')
    setInput('')

    if (!run) return

    const agent = getPresetAgent(agentId)
    const finalPrompt = agent ? buildAgentPrompt(agent, value) : value

    const runnerContextId = activeSession?.runnerContexts?.[runner]
    setRunningTraceId(traceId)
    console.log('[QuickAssistant] Running with vaultId:', project.id, 'repoPath:', project.repoPath)
    run({
      runner,
      vaultId: project.id,
      prompt: finalPrompt,
      traceId,
      contextId: runnerContextId
    }).catch(() => {
      setRunningTraceId(null)
    })
  }

  const handleNewSession = async () => {
    const newSession: Session = {
      id: `session-${Date.now()}`,
      title: `Session ${sessions.length + 1}`,
      messages: []
    }
    await chat.addSession(newSession)
  }

  const handleInterrupt = () => {
    if (!runningTraceId || !cancel) return
    void cancel(runningTraceId)
  }

  // Subscribe to Runner events
  // 使用 RAF 节流，将多个事件批量处理，减少重渲染
  useEffect(() => {
    const queueRef = { current: [] as RunnerEvent[] }
    const pendingSync = { current: new Map<string, string>() }
    let rafId: number | null = null

    const flush = () => {
      rafId = null
      const batch = queueRef.current
      if (batch.length === 0) return
      chat.applyRunnerEventsBatch(batch)
      queueRef.current = []

      for (const [traceId, sessionId] of pendingSync.current) {
        const messageId = `assistant-${traceId}`
        chat.syncMessageToBackend(sessionId, messageId, true)
      }
      pendingSync.current.clear()
    }

    const scheduleFlush = (immediate = false) => {
      if (immediate) {
        // 关键事件立即处理
        if (rafId !== null) {
          cancelAnimationFrame(rafId)
          rafId = null
        }
        flush()
      } else if (rafId === null) {
        // 普通事件用 RAF 节流
        rafId = requestAnimationFrame(flush)
      }
    }

    const unsubscribe = subscribe((event: RunnerEvent) => {
      // 只打印关键事件，减少日志噪音
      if (event.type !== 'log' && event.type !== 'text') {
        console.log('[QuickAssistant] Received event:', event.type, 'traceId:', event.traceId)
      }

      const isImportantEvent = event.type === 'exit' || event.type === 'error' || event.type === 'start'

      if (event.type === 'exit') {
        const ok = (event.code ?? 1) === 0
        const timeDisplay =
          typeof event.durationMs === 'number' ? ` ${humanizeDuration(event.durationMs)}` : ''
        if (ok) {
          toast.success(t('globalChat.execDone', '执行完成') + timeDisplay)
          playSfx('notify')
        } else {
          toast.error(
            t('globalChat.execFailed', '执行失败') + ` (exit ${event.code ?? '?'})${timeDisplay}`
          )
        }
        playAudioFx('end')
        setRunningTraceId(null)
        if (activeSessionId) {
          pendingSync.current.set(event.traceId, activeSessionId)
        }
      } else if (event.type === 'error') {
        toast.error(event.message || t('globalChat.execError', '执行出错'))
        setRunningTraceId(null)
        if (activeSessionId) {
          pendingSync.current.set(event.traceId, activeSessionId)
        }
      }

      queueRef.current.push(event)
      scheduleFlush(isImportantEvent)
    })

    return () => {
      unsubscribe()
      if (rafId !== null) {
        cancelAnimationFrame(rafId)
      }
      queueRef.current = []
      pendingSync.current.clear()
    }
  }, [subscribe, activeSessionId, chat, playSfx, t])

  // 使用 ref 存储稳定的值，避免 renderBubble 依赖项过多导致频繁重建
  const vaultIdRef = useRef(project.id)
  vaultIdRef.current = project.id
  const sessionIdRef = useRef(activeSessionId ?? '')
  sessionIdRef.current = activeSessionId ?? ''

  // 渲染消息气泡
  // 气泡组件已用 memo 包装，不需要任何依赖项
  const renderBubble = useCallback(
    (msg: Message) => {
      const timestamp = getMessageTimestamp(msg)
      const isUser = msg.role === 'user'
      const isAgent = msg.role === 'assistant' && !!msg.traceId
      if (isAgent) {
        return (
          <AgentMessageBubble
            msg={msg}
            vaultId={vaultIdRef.current}
            sessionId={sessionIdRef.current}
            timestamp={timestamp}
          />
        )
      }
      if (isUser) {
        return (
          <UserMessageBubble
            text={msg.content}
            vaultId={vaultIdRef.current}
            timestamp={timestamp}
          />
        )
      }
      return (
        <AssistantMessageBubble
          text={msg.content}
          vaultId={vaultIdRef.current}
          timestamp={timestamp}
        />
      )
    },
    []
  )

  return (
    <div className="flex h-full flex-col">
      {/* Header - Compact with session dropdown */}
      <div className="flex items-center justify-between border-b px-3 py-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-48">
            {sessions.map((s) => (
              <DropdownMenuItem
                key={s.id}
                onClick={() => chat.setActiveSessionId(s.id)}
                className={cn(s.id === activeSessionId && "bg-accent")}
              >
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <div className={cn(
                    "h-2 w-2 rounded-full shrink-0",
                    s.id === activeSessionId ? "bg-primary" : "bg-muted-foreground/30"
                  )} />
                  <span className="truncate">{s.title}</span>
                </div>
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => void handleNewSession()}>
              <Plus className="h-4 w-4 mr-2" />
              {t('globalChat.newSession', '新建会话')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="flex min-w-0 flex-1 items-center gap-2">
          <MessageSquare className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="text-sm font-medium truncate">{t('globalChat.title', '对话')}</span>
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 shrink-0"
            onClick={() => void handleNewSession()}
            title={t('globalChat.newSession', '新建会话')}
          >
            <Plus className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex flex-1 flex-col min-h-0 overflow-hidden px-3 pt-3">
        <MessageList messages={messages} renderMessage={renderBubble} />
      </div>

      {/* Composer */}
      <div className="border-t p-3">
        <Composer
          value={input}
          onChange={setInput}
          onSend={() => void handleSend()}
          isRunning={!!runningTraceId}
          onInterrupt={handleInterrupt}
          runner={runner}
          onRunnerChange={setRunner}
          runnerConfigured={runnerConfigured}
        />
      </div>
    </div>
  )
}

export default QuickAssistantPanel
