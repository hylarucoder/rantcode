/**
 * QuickAssistantContent - SessionTask-based Quick Assistant
 *
 * Implementation using SessionTask architecture:
 * - useSessionTaskChat for data and actions
 * - SessionTask/SessionTurn entities instead of Session/Message
 */

import { useEffect, useRef, useState, useCallback, useMemo } from 'react'

import { MessageSquare, Plus, X, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { MarkdownContent } from '@/components/MarkdownContent'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { useVendorTokensQuery } from '@/features/settings/api/runnersHooks'
import { Composer, type ComposerSendOptions } from '@/features/workspace/components/Composer'
import { useSessionTaskChat } from '@/hooks/useSessionTaskChat'
import { useMarkdownRenderer } from '@/hooks/useMarkdownRenderer'
import { playAudioFx } from '@/lib/audioFx'
import { cn } from '@/lib/utils'
import { useSfx } from '@/hooks/useSfx'
import { buildAgentPrompt, getPresetAgent } from '@shared/agents'
import type { RunnerRunOptions } from '@shared/types/webui'
import type { SessionTurn, SessionTurnOutput } from '@shared/schemas/session'

import { getSettingsRouteForRunner, getTokenKeyForRunner } from '../utils/runnerUtils'

// Renders both user input and assistant output for a SessionTurn
function TurnBubble({
  turn,
  isStreaming,
  streamingOutput
}: {
  turn: SessionTurn
  isStreaming: boolean
  streamingOutput: SessionTurnOutput | null
}) {
  const assistantContent = isStreaming
    ? (streamingOutput?.content ?? '')
    : (turn.output?.content ?? '')
  const hasAssistantContent = assistantContent.trim().length > 0

  const toolCalls = isStreaming
    ? (streamingOutput?.toolCalls ?? [])
    : (turn.output?.toolCalls ?? [])

  const assistantMarkdown = useMarkdownRenderer(assistantContent, {
    debounceMs: isStreaming ? 300 : 0
  })

  // Show skeleton loader when streaming/running but no content yet
  const showSkeleton =
    (isStreaming || turn.status === 'running') && !assistantContent && toolCalls.length === 0

  return (
    <>
      {/* User Input Bubble */}
      <div
        className={cn(
          'mb-4 max-w-[85%] rounded-lg p-3',
          'ml-auto bg-primary text-primary-foreground'
        )}
      >
        <p className="text-sm whitespace-pre-wrap">{turn.input.content}</p>
      </div>

      {/* Tool Calls Display */}
      {toolCalls.length > 0 && (
        <div className="mb-4 space-y-2">
          {toolCalls.map((tool, idx) => (
            <div
              key={tool.id || idx}
              className="flex items-start gap-2 rounded-md border border-border/50 bg-muted/50 px-3 py-2 text-xs"
            >
              <span className="font-mono text-muted-foreground">⚡</span>
              <div className="flex-1 min-w-0">
                <span className="font-medium text-foreground">{tool.toolName}</span>
                {tool.input && 'command' in tool.input && (
                  <span className="ml-2 text-muted-foreground truncate block">
                    {String(tool.input.command).slice(0, 80)}
                    {String(tool.input.command).length > 80 && '...'}
                  </span>
                )}
                {tool.input && 'file_path' in tool.input && (
                  <span className="ml-2 text-muted-foreground truncate block">
                    {String(tool.input.file_path)}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Assistant Output Bubble */}
      {(showSkeleton || hasAssistantContent) && (
        <div className={cn('mb-4 max-w-[85%] rounded-lg p-3', 'bg-muted')}>
          {showSkeleton ? (
            // Elegant skeleton loading placeholder
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary/60 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
                </span>
                <span className="text-xs text-muted-foreground animate-pulse">思考中...</span>
              </div>
              <div className="space-y-1.5">
                <div className="h-3 w-3/4 rounded bg-muted-foreground/10 animate-pulse" />
                <div
                  className="h-3 w-1/2 rounded bg-muted-foreground/10 animate-pulse"
                  style={{ animationDelay: '0.15s' }}
                />
              </div>
            </div>
          ) : assistantMarkdown.html ? (
            <MarkdownContent html={assistantMarkdown.html} className="text-sm" flexMode={true} />
          ) : (
            <p className="text-sm whitespace-pre-wrap">{assistantContent}</p>
          )}
          {turn.status === 'running' && hasAssistantContent && (
            <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-primary ml-1" />
          )}
        </div>
      )}
    </>
  )
}

export interface QuickAssistantContentProps {
  project: { id: string; name?: string; repoPath: string }
  onClose: () => void
  referenceFilePath?: string | null
  onReferenceConsumed?: () => void
  initialPrompt?: string | null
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

  // === SessionTask Chat Hook ===
  const chat = useSessionTaskChat(project.id)
  const {
    tasks,
    activeTaskId,
    activeTask,
    activeTurns,
    loaded,
    streamingTurnId,
    streamingOutput,
    isRunning,
    setActiveTaskId,
    createAndRunTask,
    cancelTask,
    deleteTask
  } = chat

  // === Local State ===
  const [input, setInput] = useState('')
  const [runner, setRunner] = useState<NonNullable<RunnerRunOptions['runner']>>('opencode-glm')
  const [agentId] = useState('general')
  const [currentTraceId, setCurrentTraceId] = useState<string | null>(null)

  const { play: playSfx } = useSfx()

  // === Token Check ===
  const tokensQuery = useVendorTokensQuery()
  const tokens = useMemo(() => tokensQuery.data ?? {}, [tokensQuery.data])
  const tokenKey = getTokenKeyForRunner(runner)
  const runnerConfigured = !tokenKey || !!tokens[tokenKey]

  // === Reference/Initial Prompt Handling ===
  useEffect(() => {
    if (referenceFilePath && loaded) {
      const reference = `@.rantnote/${referenceFilePath} `
      setInput(reference)
      onReferenceConsumed?.()
    }
  }, [referenceFilePath, loaded, onReferenceConsumed])

  useEffect(() => {
    if (initialPrompt && loaded) {
      setInput(initialPrompt)
      onInitialPromptConsumed?.()
    }
  }, [initialPrompt, loaded, onInitialPromptConsumed])

  // === Message List Ref for Auto-scroll ===
  const messagesEndRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [activeTurns, streamingOutput])

  // === Send Handler ===
  const handleSend = useCallback(
    async (options?: ComposerSendOptions) => {
      if (isRunning || !project) return
      const value = input.trim()
      if (!value) return

      // Check API key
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

      // Build prompt
      const agent = getPresetAgent(agentId)
      let finalPrompt = agent ? buildAgentPrompt(agent, value) : value

      if (options?.skillContext) {
        finalPrompt = `[Using skill: ${options.skillName}]\n\n${options.skillContext}\n\n---\n\nUser request:\n${finalPrompt}`
      }

      playAudioFx('start')
      setInput('')

      try {
        const result = await createAndRunTask({
          title: value.slice(0, 50),
          content: finalPrompt,
          runner,
          model: runner,
          provider: 'claude',
          onEvent: () => {
            // Event handling is automatic via store
          },
          onComplete: () => {
            playAudioFx('end')
            toast.success(t('globalChat.execDone', '执行完成'))
            playSfx('notify')
            setCurrentTraceId(null)
          },
          onError: (error: Error) => {
            playAudioFx('end')
            toast.error(error.message || t('globalChat.execError', '执行出错'))
            setCurrentTraceId(null)
          }
        })
        setCurrentTraceId(result.traceId)
      } catch (error) {
        const message =
          error instanceof Error ? error.message : t('globalChat.execError', '执行出错')
        console.error('[QuickAssistant] createAndRunTask failed:', error)
        toast.error(message)
      }
    },
    [isRunning, project, input, runner, tokens, agentId, t, navigate, createAndRunTask, playSfx]
  )

  // === New Task Handler ===
  const handleNewTask = useCallback(async () => {
    // Just clear the active task to show empty state
    setActiveTaskId(null)
    setInput('')
  }, [setActiveTaskId])

  // === Interrupt Handler ===
  const handleInterrupt = useCallback(() => {
    if (!activeTaskId || !currentTraceId) return
    void cancelTask(activeTaskId, currentTraceId)
    setCurrentTraceId(null)
  }, [activeTaskId, currentTraceId, cancelTask])

  // === Task Indicator ===
  function getTaskIndicatorClass(taskId: string): string {
    const baseClass = 'h-2 w-2 rounded-full shrink-0'
    if (taskId === activeTaskId) {
      return cn(baseClass, 'bg-primary')
    }
    return cn(baseClass, 'bg-muted-foreground/30')
  }

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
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
          <DropdownMenuContent align="start" className="w-56">
            {tasks
              .filter((t) => !t.archived)
              .map((task) => (
                <DropdownMenuItem
                  key={task.id}
                  onClick={() => setActiveTaskId(task.id)}
                  className={cn(task.id === activeTaskId && 'bg-accent')}
                >
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <div className={getTaskIndicatorClass(task.id)} />
                    <span className="truncate flex-1">{task.title}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-5 w-5 opacity-50 hover:opacity-100"
                      onClick={(e) => {
                        e.stopPropagation()
                        void deleteTask(task.id)
                      }}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </DropdownMenuItem>
              ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => void handleNewTask()}>
              <Plus className="h-4 w-4 mr-2" />
              {t('globalChat.newSession', '新建会话')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="flex min-w-0 flex-1 items-center gap-2">
          <MessageSquare className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="text-sm font-medium truncate">
            {activeTask?.title || t('globalChat.title', '对话')}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 shrink-0"
            onClick={() => void handleNewTask()}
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
      <div className="flex flex-1 flex-col min-h-0 overflow-auto px-3 pt-3">
        {!activeTask && tasks.length === 0 && (
          <div className="flex-1 flex items-center justify-center text-muted-foreground">
            <p className="text-sm">
              {t('globalChat.welcome', '你可以询问关于这个项目的任何问题。')}
            </p>
          </div>
        )}
        {activeTurns.map((turn) => (
          <TurnBubble
            key={turn.id}
            turn={turn}
            isStreaming={turn.id === streamingTurnId}
            streamingOutput={turn.id === streamingTurnId ? streamingOutput : null}
          />
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Composer */}
      <div className="border-t p-3">
        <Composer
          value={input}
          onChange={setInput}
          onSend={(opts) => void handleSend(opts)}
          isRunning={isRunning}
          onInterrupt={handleInterrupt}
          runner={runner}
          onRunnerChange={setRunner}
          runnerConfigured={runnerConfigured}
        />
      </div>
    </div>
  )
}
