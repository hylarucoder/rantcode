/**
 * QuickAssistantContent - Shared content component for Quick Assistant
 *
 * Used by both QuickAssistantPanel (squeeze mode) and QuickAssistantSheet (overlay mode)
 * Contains all the chat logic, message rendering, and composer functionality
 */

import { useEffect, useRef, useState } from 'react'

import { MessageSquare, Plus, X } from 'lucide-react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { useClaudeTokensQuery } from '@/features/settings/api/runnersHooks'
import { AgentMessageBubble } from '@/features/workspace/components/AgentMessageBubble'
import { AssistantMessageBubble } from '@/features/workspace/components/AssistantMessageBubble'
import { Composer, type ComposerSendOptions } from '@/features/workspace/components/Composer'
import { MessageList } from '@/features/workspace/components/MessageList'
import { UserMessageBubble } from '@/features/workspace/components/UserMessageBubble'
import { useAgentRunner } from '@/features/workspace/hooks/useAgentRunner'
import { useVaultChat } from '@/features/workspace/hooks/useVaultChat'
import type { Message, Session } from '@/features/workspace/types'
import { playAudioFx } from '@/lib/audioFx'
import { cn } from '@/lib/utils'
import { useSfx } from '@/shared/hooks/useSfx'
import { buildAgentPrompt, getPresetAgent } from '@shared/agents'
import type { RunnerEvent, RunnerRunOptions } from '@shared/types/webui'
import { humanizeDuration } from '@shared/utils/humanize'

import {
  getMessageTimestamp,
  getSettingsRouteForRunner,
  getTokenKeyForRunner
} from '../utils/runnerUtils'

export interface QuickAssistantContentProps {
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

export function QuickAssistantContent({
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
    chat.ensure()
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
      const reference = `@.rantnote/${referenceFilePath} `
      setInput(reference)
      onReferenceConsumed?.()
    }
  }, [referenceFilePath, loaded, onReferenceConsumed])

  // 当有初始提示词时，预填到输入框
  useEffect(() => {
    if (initialPrompt && loaded) {
      setInput(initialPrompt)
      onInitialPromptConsumed?.()
    }
  }, [initialPrompt, loaded, onInitialPromptConsumed])

  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? sessions[0]
  const messages = activeSession?.messages ?? []

  const { run, subscribe, cancel } = useAgentRunner()
  const { play: playSfx } = useSfx()

  // 获取 tokens 用于检查 API key 是否已配置
  const tokensQuery = useClaudeTokensQuery()
  const tokens = tokensQuery.data ?? {}

  const tokenKey = getTokenKeyForRunner(runner)
  const runnerConfigured = !tokenKey || !!tokens[tokenKey]

  async function handleSend(options?: ComposerSendOptions): Promise<void> {
    if (runningTraceId || !project) return
    const value = input.trim()
    if (!value) return
    const targetSessionId = activeSession?.id ?? sessions[0]?.id
    if (!targetSessionId) return

    // 检查当前 runner 是否需要 API key
    const currentTokenKey = getTokenKeyForRunner(runner)
    if (currentTokenKey && !tokens[currentTokenKey]) {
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
    let finalPrompt = agent ? buildAgentPrompt(agent, value) : value

    // 如果有 skill context，附加在 prompt 前面
    if (options?.skillContext) {
      finalPrompt = `[Using skill: ${options.skillName}]\n\n${options.skillContext}\n\n---\n\nUser request:\n${finalPrompt}`
    }

    const runnerContextId = activeSession?.runnerContexts?.[runner]
    setRunningTraceId(traceId)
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

  async function handleNewSession(): Promise<void> {
    const newSession: Session = {
      id: `session-${Date.now()}`,
      title: `Session ${sessions.length + 1}`,
      messages: []
    }
    await chat.addSession(newSession)
  }

  function handleInterrupt(): void {
    if (!runningTraceId || !cancel) return
    void cancel(runningTraceId)
  }

  // Subscribe to Runner events
  // 使用 RAF 节流，将多个事件批量处理，减少重渲染
  useEffect(() => {
    const queueRef = { current: [] as RunnerEvent[] }
    const pendingSync = { current: new Map<string, string>() }
    let rafId: number | null = null

    function flush(): void {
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

    function scheduleFlush(immediate = false): void {
      if (immediate) {
        if (rafId !== null) {
          cancelAnimationFrame(rafId)
          rafId = null
        }
        flush()
      } else if (rafId === null) {
        rafId = requestAnimationFrame(flush)
      }
    }

    function handleRunnerEvent(event: RunnerEvent): void {
      const isImportantEvent =
        event.type === 'exit' || event.type === 'error' || event.type === 'start'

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
    }

    const unsubscribe = subscribe(handleRunnerEvent)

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
  function renderBubble(msg: Message): React.ReactNode {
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
  }

  function getSessionIndicatorClass(sessionId: string): string {
    const baseClass = 'h-2 w-2 rounded-full shrink-0'
    if (sessionId === activeSessionId) {
      return cn(baseClass, 'bg-primary')
    }
    return cn(baseClass, 'bg-muted-foreground/30')
  }

  return (
    <div className="flex h-full flex-col">
      {/* Header - Compact with session dropdown */}
      <div className="flex items-center justify-between border-b px-3 py-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-48">
            {sessions.map((s) => (
              <DropdownMenuItem
                key={s.id}
                onClick={() => chat.setActiveSessionId(s.id)}
                className={cn(s.id === activeSessionId && 'bg-accent')}
              >
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <div className={getSessionIndicatorClass(s.id)} />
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
          onSend={(opts) => void handleSend(opts)}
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
