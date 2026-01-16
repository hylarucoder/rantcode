/**
 * OpenCode SDK Runner
 *
 * 基于 @opencode-ai/sdk 的 Client-Server 架构实现
 * 替代原有的 @anthropic-ai/claude-agent-sdk
 */
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { appendFileSync, existsSync, mkdirSync } from 'node:fs'
import { app } from 'electron'

import type { Runner } from '@shared/runners'
import type { RunnerEvent, RunnerRunOptions } from '@shared/types/webui'

import { notify } from '../../bridges/notify'
import { resolveVaultRoot } from '../../services/vaults'
import { loggerService } from '../../services/logger'

import { ensureOpenCodeServer } from './server'
import { getOpenCodeSessionId, mapOpenCodeEventToRunnerEvents, type OpenCodeEvent } from './events'
import { getProviderConfigForRunner, configureAuthForRunner } from './utils'

const log = loggerService.child('opencode-runner')

// ============================================================================
// Event Log Persistence
// ============================================================================

const EVENT_LOGS_DIR = join(app.getPath('userData'), 'event-logs')

function ensureLogDir(): void {
  if (!existsSync(EVENT_LOGS_DIR)) {
    mkdirSync(EVENT_LOGS_DIR, { recursive: true })
  }
}

function persistEventLog(traceId: string, payload: RunnerEvent): void {
  try {
    ensureLogDir()
    const logFile = join(EVENT_LOGS_DIR, `${traceId}.jsonl`)
    const logEntry = { timestamp: Date.now(), ...payload }
    appendFileSync(logFile, JSON.stringify(logEntry) + '\n')
  } catch (err) {
    log.error('Failed to write log:', err as Record<string, unknown>)
  }
}

function dispatchEvent(
  contentsId: number,
  payload: RunnerEvent,
  sessionBinding?: { sessionRunId: string; sessionTurnId: string }
): void {
  // Attach complete session event fields if binding is provided
  // This allows Renderer to skip event transformation
  const enrichedPayload = sessionBinding
    ? {
        ...payload,
        id: randomUUID(),
        sessionRunId: sessionBinding.sessionRunId,
        sessionTurnId: sessionBinding.sessionTurnId,
        createdAt: Date.now()
      }
    : payload
  persistEventLog(payload.traceId, enrichedPayload)
  notify('runner', contentsId, enrichedPayload)
}

// ============================================================================
// Event Coalescing
// ============================================================================

function coalesceRunnerEvents(traceId: string, events: RunnerEvent[]): RunnerEvent[] {
  if (events.length <= 1) return events

  const output: RunnerEvent[] = []
  let pendingDelta = ''
  let pendingReplace: RunnerEvent | null = null
  let pendingThinkingDelta = ''
  let pendingThinkingReplace: RunnerEvent | null = null

  const flushText = (): void => {
    if (pendingReplace) {
      output.push(pendingReplace)
      pendingReplace = null
      pendingDelta = ''
      return
    }
    if (pendingDelta) {
      output.push({ type: 'text_delta', traceId, delta: pendingDelta })
      pendingDelta = ''
    }
  }

  const flushThinking = (): void => {
    if (pendingThinkingReplace) {
      output.push(pendingThinkingReplace)
      pendingThinkingReplace = null
      pendingThinkingDelta = ''
      return
    }
    if (pendingThinkingDelta) {
      output.push({ type: 'thinking_delta', traceId, delta: pendingThinkingDelta })
      pendingThinkingDelta = ''
    }
  }

  for (const event of events) {
    if (event.type === 'text_replace') {
      flushThinking()
      pendingReplace = event
      pendingDelta = ''
      continue
    }
    if (event.type === 'text_delta') {
      flushThinking()
      if (!pendingReplace) {
        pendingDelta += event.delta
      }
      continue
    }
    if (event.type === 'thinking_replace') {
      flushText()
      pendingThinkingReplace = event
      pendingThinkingDelta = ''
      continue
    }
    if (event.type === 'thinking_delta') {
      flushText()
      if (!pendingThinkingReplace) {
        pendingThinkingDelta += event.delta
      }
      continue
    }
    flushText()
    flushThinking()
    output.push(event)
  }

  flushText()
  flushThinking()
  return output
}

// ============================================================================
// Session State
// ============================================================================

const runningSessions = new Map<
  string,
  {
    sessionId: string
    abortController: AbortController
  }
>()

// ============================================================================
// Event Handling Helpers
// ============================================================================

interface EventHandlerContext {
  sessionId: string
  traceId: string
  targetContentsId: number
  messageRoles: Map<string, string>
  pendingPartEvents: Map<string, OpenCodeEvent[]>
  sessionEventCount: number
  mappedEventCount: number
  // Session binding for content events (optional)
  sessionBinding?: { sessionRunId: string; sessionTurnId: string }
}

/**
 * 检查事件是否属于当前 session
 */
function shouldHandleEvent(event: OpenCodeEvent, sessionId: string): boolean {
  const eventSessionId = getOpenCodeSessionId(event)
  return eventSessionId === sessionId
}

/**
 * 处理 message.updated 事件，更新 role 缓存
 * 返回 true 表示事件已处理完毕
 */
function handleMessageUpdate(event: OpenCodeEvent, ctx: EventHandlerContext): boolean {
  if (event.type !== 'message.updated') return false

  const info = (event.properties as { info?: { id?: string; role?: string } })?.info
  if (!info?.id || !info?.role) return true

  ctx.messageRoles.set(info.id, info.role)

  // 处理缓冲的 part 事件
  const pending = ctx.pendingPartEvents.get(info.id)
  if (pending) {
    ctx.pendingPartEvents.delete(info.id)
    if (info.role === 'assistant') {
      const mappedEvents = pending.flatMap((pendingEvent) =>
        mapOpenCodeEventToRunnerEvents(ctx.traceId, pendingEvent)
      )
      const coalesced = coalesceRunnerEvents(ctx.traceId, mappedEvents)
      ctx.mappedEventCount += coalesced.length
      for (const mappedEvent of coalesced) {
        dispatchEvent(ctx.targetContentsId, mappedEvent, ctx.sessionBinding)
      }
    }
  }

  return true
}

/**
 * 处理 message.part.updated 事件
 * 返回需要发送的事件数组，或 null 表示事件被缓冲
 */
function handlePartUpdate(event: OpenCodeEvent, ctx: EventHandlerContext): RunnerEvent[] | null {
  if (event.type !== 'message.part.updated') return []

  const part = (event.properties as { part?: { messageID?: string; type?: string } })?.part
  const messageId = part?.messageID
  if (!messageId) return null

  const partType = part?.type
  const role = ctx.messageRoles.get(messageId)

  if (!role) {
    // reasoning parts 可以在 role 未知时直接处理
    if (partType !== 'reasoning') {
      // 缓冲其他类型的 part
      const pending = ctx.pendingPartEvents.get(messageId) ?? []
      pending.push(event)
      ctx.pendingPartEvents.set(messageId, pending.length <= 20 ? pending : pending.slice(-20))
      return null
    }
  }

  if (role && role !== 'assistant') return null

  return mapOpenCodeEventToRunnerEvents(ctx.traceId, event)
}

// ============================================================================
// Main Runner Function
// ============================================================================

export async function runOpenCodeSDKStreaming(
  targetContentsId: number,
  payload: RunnerRunOptions
): Promise<{ traceId: string }> {
  const prompt = payload?.prompt?.trim()
  if (!prompt) {
    throw new Error('Prompt is required to run OpenCode')
  }

  const traceId =
    typeof payload?.traceId === 'string' && payload.traceId.length > 0
      ? payload.traceId
      : randomUUID()

  const vaultId = payload?.vaultId
  if (!vaultId) {
    throw new Error('vaultId is required to run OpenCode')
  }

  const repoRoot = await resolveVaultRoot(vaultId)
  const runner = payload.runner as Runner
  const abortController = new AbortController()
  const startedAt = Date.now()

  // 发送开始事件
  dispatchEvent(targetContentsId, {
    type: 'start',
    traceId,
    command: ['opencode-sdk', runner],
    cwd: repoRoot
  })

  log.info(`OpenCode query started, runner: ${runner}, cwd: ${repoRoot}`)

  try {
    const client = await ensureOpenCodeServer()

    // 配置认证
    await configureAuthForRunner(client, runner)

    // 获取 provider 和 model 配置
    const { providerId, modelId } = getProviderConfigForRunner(runner)

    // 创建 session
    const sessionResult = await client.session.create({
      body: { title: `RantNote-${traceId}` },
      query: { directory: repoRoot }
    })

    if (sessionResult.error) {
      throw new Error('Failed to create session: ' + JSON.stringify(sessionResult.error))
    }

    const sessionId = sessionResult.data?.id
    if (!sessionId) {
      throw new Error('Session created but no ID returned')
    }
    log.info(`Session created: ${sessionId}`)

    // 保存 session 引用
    runningSessions.set(traceId, { sessionId, abortController })

    // Session binding for content events
    const sessionBinding =
      payload.sessionRunId && payload.sessionTurnId
        ? { sessionRunId: payload.sessionRunId, sessionTurnId: payload.sessionTurnId }
        : undefined

    // 发送 context 事件
    dispatchEvent(
      targetContentsId,
      {
        type: 'context',
        traceId,
        contextId: sessionId
      },
      sessionBinding
    )

    // 订阅事件流
    const eventAbortController = new AbortController()
    const eventResult = await client.event.subscribe({
      query: { directory: repoRoot },
      signal: eventAbortController.signal
    })

    // 事件处理上下文
    const ctx: EventHandlerContext = {
      sessionId,
      traceId,
      targetContentsId,
      messageRoles: new Map(),
      pendingPartEvents: new Map(),
      sessionEventCount: 0,
      mappedEventCount: 0,
      sessionBinding
    }

    let cleanedUp = false
    let diagnosticTimer: NodeJS.Timeout | null = null

    const cleanup = (exitCode: number, signal: string | null): void => {
      if (cleanedUp) return
      cleanedUp = true

      if (diagnosticTimer) {
        clearTimeout(diagnosticTimer)
        diagnosticTimer = null
      }

      try {
        eventAbortController.abort()
      } catch {
        // ignore
      }
      runningSessions.delete(traceId)
      dispatchEvent(targetContentsId, {
        type: 'exit',
        traceId,
        code: exitCode,
        signal,
        durationMs: Date.now() - startedAt
      })
    }

    const handleEvent = (event: unknown): void => {
      if (abortController.signal.aborted || cleanedUp) return

      const openCodeEvent = event as OpenCodeEvent
      if (!shouldHandleEvent(openCodeEvent, sessionId)) return

      ctx.sessionEventCount += 1

      // 处理 message.updated
      if (handleMessageUpdate(openCodeEvent, ctx)) return

      // 处理 message.part.updated
      if (openCodeEvent.type === 'message.part.updated') {
        const events = handlePartUpdate(openCodeEvent, ctx)
        if (events === null) return // 被缓冲
        if (events.length > 0) {
          ctx.mappedEventCount += events.length
          for (const mappedEvent of events) {
            dispatchEvent(targetContentsId, mappedEvent, ctx.sessionBinding)
          }
        }
        return
      }

      // session.idle 表示会话完成
      if (openCodeEvent.type === 'session.idle') {
        cleanup(0, null)
        return
      }

      // session.error 表示会话出错
      if (openCodeEvent.type === 'session.error') {
        const mappedEvents = mapOpenCodeEventToRunnerEvents(traceId, openCodeEvent)
        ctx.mappedEventCount += mappedEvents.length
        for (const mappedEvent of mappedEvents) {
          dispatchEvent(targetContentsId, mappedEvent, ctx.sessionBinding)
        }
        cleanup(1, null)
        return
      }

      // 其他事件
      const mappedEvents = mapOpenCodeEventToRunnerEvents(traceId, openCodeEvent)
      ctx.mappedEventCount += mappedEvents.length
      for (const mappedEvent of mappedEvents) {
        dispatchEvent(targetContentsId, mappedEvent, ctx.sessionBinding)
      }
    }

    const consumeEvents = async (): Promise<void> => {
      try {
        for await (const event of eventResult.stream) {
          if (abortController.signal.aborted || cleanedUp) break
          handleEvent(event)
        }
      } catch (error) {
        if (!abortController.signal.aborted && !cleanedUp) {
          log.error('OpenCode event stream error:', error as Record<string, unknown>)
          cleanup(1, null)
        }
      }
    }

    // 启动事件消费（不阻塞）
    void consumeEvents()

    // 监听 abort 信号
    abortController.signal.addEventListener('abort', () => cleanup(130, 'SIGINT'))

    // 发送 prompt
    try {
      const promptResult = await client.session.prompt({
        path: { id: sessionId },
        query: { directory: repoRoot },
        body: {
          model: { providerID: providerId, modelID: modelId },
          parts: [{ type: 'text', text: prompt }]
        }
      })

      const resultData = promptResult as { data?: unknown; error?: unknown }
      if (resultData.error) {
        log.error('Prompt returned error:', { error: JSON.stringify(resultData.error) })
      }

      // Fallback diagnostic: poll messages if no events after 4s
      if (!diagnosticTimer) {
        diagnosticTimer = setTimeout(() => {
          void (async () => {
            if (cleanedUp || abortController.signal.aborted) return
            if (ctx.sessionEventCount > 0 || ctx.mappedEventCount > 0) return
            try {
              const messagesResult = await client.session.messages({
                path: { id: sessionId },
                query: { directory: repoRoot }
              })
              if (messagesResult.error) {
                log.warn('Session messages poll error', { error: messagesResult.error })
              }
            } catch (err) {
              log.warn('Session messages poll failed', { error: String(err) })
            }
          })()
        }, 4000)
      }
    } catch (promptError) {
      log.error('Failed to send prompt:', promptError as Record<string, unknown>)
      cleanup(1, null)
      throw promptError
    }
  } catch (error) {
    runningSessions.delete(traceId)
    log.error('Failed to start OpenCode session:', error as Record<string, unknown>)

    // Use payload session binding for error events
    const errorSessionBinding =
      payload.sessionRunId && payload.sessionTurnId
        ? { sessionRunId: payload.sessionRunId, sessionTurnId: payload.sessionTurnId }
        : undefined

    dispatchEvent(
      targetContentsId,
      {
        type: 'error',
        traceId,
        code: 'RUNNER_ERROR',
        message: error instanceof Error ? error.message : 'Failed to start OpenCode session'
      },
      errorSessionBinding
    )
    dispatchEvent(targetContentsId, {
      type: 'exit',
      traceId,
      code: 1,
      signal: null,
      durationMs: Date.now() - startedAt
    })
    throw error
  }

  return { traceId }
}

/**
 * 取消正在运行的 OpenCode Session
 */
export function cancelOpenCodeSDK(traceId: string): { ok: boolean } {
  const running = runningSessions.get(traceId)
  if (!running) return { ok: false }

  try {
    running.abortController.abort()
    runningSessions.delete(traceId)
    log.info(`Session cancelled: ${running.sessionId}`)
    return { ok: true }
  } catch (error) {
    log.error('Failed to cancel session:', error as Record<string, unknown>)
    return { ok: false }
  }
}
