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

import { CLAUDE_VENDOR_CONFIGS } from '@shared/config/claudeVendors'
import type { Runner } from '@shared/runners'
import type { RunnerRunOptions } from '@shared/types/webui'

import { notify } from '../../notifyBridge'
import { resolveVaultRoot } from '../../services/vaults'
import { loggerService } from '../../services/loggerService'
import { readClaudeTokens, type ClaudeTokens } from '../../settings/tokens'
import { RUNNER_CONFIGS } from '../detect'

import { ensureOpenCodeServer } from './server'
import { getOpenCodeSessionId, mapOpenCodeEventToRunnerEvents, type OpenCodeEvent } from './events'
import type { RunnerEvent } from '@shared/types/webui'

// OpenCode Client 类型定义 (避免 ESM 导入)
interface OpenCodeClient {
  auth: {
    set: (options: { path: { id: string }; body: { type: string; key: string } }) => Promise<unknown>
  }
  session: {
    create: (options: {
      body: { title: string }
      query?: { directory?: string }
    }) => Promise<{
      data?: { id: string }
      error?: unknown
    }>
    prompt: (options: {
      path: { id: string }
      query?: { directory?: string }
      body: {
        model: { providerID: string; modelID: string }
        parts: Array<{ type: string; text: string }>
      }
    }) => Promise<unknown>
    messages: (options: {
      path: { id: string }
      query?: { directory?: string }
    }) => Promise<{
      data?: Array<{
        info?: { id?: string; role?: string; time?: { completed?: number }; error?: unknown }
        parts?: Array<{ type?: string; text?: string }>
      }>
      error?: unknown
    }>
  }
  event: {
    subscribe: (options?: {
      query?: { directory?: string }
      signal?: AbortSignal
    }) => Promise<{
      stream: AsyncGenerator<unknown, unknown, unknown>
    }>
  }
}

const log = loggerService.child('opencode-runner')

function coalesceRunnerEvents(events: RunnerEvent[]): RunnerEvent[] {
  if (events.length <= 1) return events

  const output: RunnerEvent[] = []
  let pendingDelta = ''
  let pendingReplace: RunnerEvent | null = null

  const flushText = () => {
    if (pendingReplace) {
      output.push(pendingReplace)
      pendingReplace = null
      pendingDelta = ''
      return
    }
    if (pendingDelta) {
      output.push({
        type: 'text_delta',
        traceId: events[0].traceId,
        delta: pendingDelta
      })
      pendingDelta = ''
    }
  }

  for (const event of events) {
    if (event.type === 'text_replace') {
      pendingReplace = event
      pendingDelta = ''
      continue
    }
    if (event.type === 'text_delta') {
      if (!pendingReplace) {
        pendingDelta += event.delta
      }
      continue
    }
    flushText()
    output.push(event)
  }

  flushText()
  return output
}

// 事件日志目录
const EVENT_LOGS_DIR = join(app.getPath('userData'), 'event-logs')

// 正在运行的 Session，用于取消操作
const runningSessions = new Map<
  string,
  {
    sessionId: string
    abortController: AbortController
  }
>()

/**
 * 确保日志目录存在
 */
function ensureLogDir(): void {
  if (!existsSync(EVENT_LOGS_DIR)) {
    mkdirSync(EVENT_LOGS_DIR, { recursive: true })
  }
}

/**
 * 记录事件到文件并派发到前端
 */
function dispatchEvent(
  contentsId: number,
  payload: Parameters<typeof notify<'runner'>>[2]
): void {
  // 持久化到文件
  try {
    ensureLogDir()
    const traceId = (payload as { traceId?: string }).traceId ?? 'unknown'
    const logFile = join(EVENT_LOGS_DIR, `${traceId}.jsonl`)
    const logEntry = {
      timestamp: Date.now(),
      ...payload
    }
    appendFileSync(logFile, JSON.stringify(logEntry) + '\n')
  } catch (err) {
    log.error('Failed to write log:', err as Record<string, unknown>)
  }

  notify('runner', contentsId, payload)
}

/**
 * 获取 Provider ID 和 Model ID
 * 根据 runner 类型返回 OpenCode 格式的 provider/model
 */
function getProviderConfig(runner: Runner): { providerId: string; modelId: string } {
  const runnerConfig = RUNNER_CONFIGS[runner]
  const vendorKey = runnerConfig.tokenEnvKey as keyof typeof CLAUDE_VENDOR_CONFIGS | undefined

  if (vendorKey && vendorKey in CLAUDE_VENDOR_CONFIGS) {
    const vendorConfig = CLAUDE_VENDOR_CONFIGS[vendorKey]
    const normalizeModelId = (modelId: string) =>
      vendorKey === 'glm' || vendorKey === 'minimax' ? modelId.toLowerCase() : modelId

    // 映射 vendor 到 OpenCode provider ID
    switch (vendorKey) {
      case 'glm':
        return { providerId: 'zhipuai', modelId: normalizeModelId(vendorConfig.models.primary) }
      case 'kimi':
        return { providerId: 'moonshotai', modelId: normalizeModelId(vendorConfig.models.primary) }
      case 'minimax':
        return { providerId: 'minimax', modelId: normalizeModelId(vendorConfig.models.primary) }
      default:
        return { providerId: 'anthropic', modelId: normalizeModelId(vendorConfig.models.primary) }
    }
  }

  // 默认 Anthropic
  return { providerId: 'anthropic', modelId: 'claude-sonnet-4-20250514' }
}

/**
 * 配置 Provider 认证
 */
async function configureAuth(runner: Runner): Promise<void> {
  const client = (await ensureOpenCodeServer()) as OpenCodeClient
  const runnerConfig = RUNNER_CONFIGS[runner]

  if (!runnerConfig.tokenEnvKey) return

  const tokens = await readClaudeTokens()
  const tokenValue = tokens[runnerConfig.tokenEnvKey as keyof ClaudeTokens]

  if (!tokenValue) {
    log.warn(`No token found for ${runner}`)
    return
  }

  const { providerId } = getProviderConfig(runner)

  log.info(`[DEBUG] Configuring auth for provider: ${providerId}, tokenEnvKey: ${runnerConfig.tokenEnvKey}`)
  log.info(`[DEBUG] Token value exists: ${!!tokenValue}, length: ${tokenValue?.length || 0}`)

  try {
    await client.auth.set({
      path: { id: providerId },
      body: { type: 'api', key: tokenValue }
    })
    log.info(`[DEBUG] Auth configured successfully for provider: ${providerId}`)
  } catch (error) {
    log.error(`[DEBUG] Failed to set auth for ${providerId}:`, error as Record<string, unknown>)
    throw error
  }
}

/**
 * 使用 OpenCode SDK 流式运行
 */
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
    const client = (await ensureOpenCodeServer()) as OpenCodeClient

    // 配置认证
    await configureAuth(runner)

    // 获取 provider 和 model 配置
    const { providerId, modelId } = getProviderConfig(runner)

    // 创建 session (必须传 directory 参数)
    log.info(`[DEBUG] Creating session with directory: ${repoRoot}`)
    const sessionResult = await client.session.create({
      body: {
        title: `RantNote-${traceId}`
      },
      query: { directory: repoRoot }
    })

    // 处理返回结果
    if ('error' in sessionResult && sessionResult.error) {
      throw new Error('Failed to create session: ' + JSON.stringify(sessionResult.error))
    }

    const sessionId = sessionResult.data?.id
    if (!sessionId) {
      throw new Error('Session created but no ID returned')
    }
    log.info(`Session created: ${sessionId}`)
    log.info(`[DEBUG] Filtering events for sessionId: ${sessionId}`)

    // 保存 session 引用，用于取消
    runningSessions.set(traceId, { sessionId, abortController })

    // 发送 context 事件
    dispatchEvent(targetContentsId, {
      type: 'context',
      traceId,
      contextId: sessionId
    })

    // 订阅事件流（按 session 目录过滤，避免漏掉目录作用域事件）
    const eventAbortController = new AbortController()
    log.info(`[DEBUG] Subscribing to event stream for session ${sessionId}...`)
    log.info(`[DEBUG] Event subscribe directory: ${repoRoot}`)
    const eventResult = await client.event.subscribe({
      query: { directory: repoRoot },
      signal: eventAbortController.signal
    })
    log.info(`[DEBUG] Event subscription established, stream ready`)

    // 清理状态标记
    let cleanedUp = false
    let sessionEventCount = 0
    let mappedEventCount = 0
    let diagnosticTimer: NodeJS.Timeout | null = null
    const messageRoles = new Map<string, string>()
    const pendingPartEvents = new Map<string, OpenCodeEvent[]>()

    // 注册清理函数
    const cleanup = (exitCode: number, signal: string | null) => {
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

    // 处理事件流
    const handleEvent = (event: unknown) => {
      if (abortController.signal.aborted || cleanedUp) {
        log.info(`[DEBUG] Ignoring event, aborted=${abortController.signal.aborted}, cleanedUp=${cleanedUp}`)
        return
      }
      const eventType = (event as { type?: string }).type
      log.info(`[DEBUG] Received event:`, { type: eventType, event: JSON.stringify(event).slice(0, 500) })

      const eventSessionId = getOpenCodeSessionId(event as OpenCodeEvent)
      if (!eventSessionId) {
        if (eventType !== 'server.connected' && eventType !== 'server.heartbeat') {
          log.info('[DEBUG] Event missing sessionID', {
            type: eventType,
            event: JSON.stringify(event).slice(0, 500)
          })
        }
        return
      }
      if (eventSessionId !== sessionId) {
        log.info('[DEBUG] Ignoring event for other session', {
          type: eventType,
          eventSessionId,
          sessionId
        })
        return
      }
      sessionEventCount += 1

      if (eventType === 'message.updated') {
        const info = (event as { properties?: { info?: { id?: string; role?: string } } }).properties?.info
        if (info?.id && info?.role) {
          messageRoles.set(info.id, info.role)
          log.info('[DEBUG] Message role recorded', { messageId: info.id, role: info.role })
          const pending = pendingPartEvents.get(info.id)
          if (pending) {
            pendingPartEvents.delete(info.id)
            if (info.role === 'assistant') {
              const pendingMapped = pending.flatMap((pendingEvent) =>
                mapOpenCodeEventToRunnerEvents(traceId, pendingEvent)
              )
              const coalesced = coalesceRunnerEvents(pendingMapped)
              mappedEventCount += coalesced.length
              for (const mappedEvent of coalesced) {
                dispatchEvent(targetContentsId, mappedEvent)
              }
            } else {
              log.info('[DEBUG] Dropped pending parts for non-assistant message', {
                messageId: info.id,
                role: info.role,
                count: pending.length
              })
            }
          }
        }
        return
      }

      if (eventType === 'message.part.updated') {
        const part = (event as { properties?: { part?: { messageID?: string; type?: string } } }).properties?.part
        const messageId = part?.messageID
        if (!messageId) {
          log.info('[DEBUG] Part missing messageID, skipping', {
            event: JSON.stringify(event).slice(0, 500)
          })
          return
        }
        const partType = part?.type
        const role = messageRoles.get(messageId)
        if (!role) {
          if (partType === 'reasoning') {
            log.info('[DEBUG] Allow reasoning before role known', { messageId })
          } else {
            const pending = pendingPartEvents.get(messageId) ?? []
            pending.push(event as OpenCodeEvent)
            if (pending.length <= 20) {
              pendingPartEvents.set(messageId, pending)
              log.info('[DEBUG] Buffered part for unknown role', { messageId, count: pending.length })
            } else {
              pendingPartEvents.set(messageId, pending.slice(-20))
              log.info('[DEBUG] Buffer limit reached, trimming', { messageId })
            }
            return
          }
        }
        if (role !== 'assistant') {
          log.info('[DEBUG] Skipping non-assistant part', { messageId, role })
          return
        }
      }

      // session.idle 表示会话完成，由事件处理触发 cleanup
      if (eventType === 'session.idle') {
        cleanup(0, null)
        return
      }
      if (eventType === 'session.error') {
        const mappedEvents = mapOpenCodeEventToRunnerEvents(traceId, event as OpenCodeEvent)
        mappedEventCount += mappedEvents.length
        log.info('[DEBUG] Mapped session.error events', {
          count: mappedEvents.length,
          types: mappedEvents.map((item) => item.type)
        })
        for (const mappedEvent of mappedEvents) {
          dispatchEvent(targetContentsId, mappedEvent)
        }
        cleanup(1, null)
        return
      }

      const mappedEvents = mapOpenCodeEventToRunnerEvents(traceId, event as OpenCodeEvent)
      mappedEventCount += mappedEvents.length
      if (mappedEvents.length > 0) {
        log.info('[DEBUG] Mapped events', {
          count: mappedEvents.length,
          types: mappedEvents.map((item) => item.type)
        })
      } else {
        log.info('[DEBUG] No mapped events', { type: eventType })
      }
      for (const mappedEvent of mappedEvents) {
        dispatchEvent(targetContentsId, mappedEvent)
      }
    }

    // 设置事件监听
    const consumeEvents = async () => {
      log.info(`[DEBUG] Starting event consumption loop...`)
      try {
        for await (const event of eventResult.stream) {
          log.info(`[DEBUG] Event iteration received`)
          if (abortController.signal.aborted || cleanedUp) {
            log.info(`[DEBUG] Breaking loop, aborted=${abortController.signal.aborted}, cleanedUp=${cleanedUp}`)
            break
          }
          handleEvent(event)
        }
        log.info(`[DEBUG] Event consumption loop ended normally`)
      } catch (error) {
        log.info(`[DEBUG] Event consumption loop error:`, { error: String(error) })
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
    log.info(`[DEBUG] Sending prompt to session ${sessionId}, provider=${providerId}, model=${modelId}`)
    log.info(`[DEBUG] Prompt content: "${prompt.slice(0, 100)}..."`)
    try {
      const promptResult = await client.session.prompt({
        path: { id: sessionId },
        query: { directory: repoRoot },
        body: {
          model: { providerID: providerId, modelID: modelId },
          parts: [{ type: 'text', text: prompt }]
        }
      })
      log.info(`[DEBUG] Prompt sent successfully:`, { result: JSON.stringify(promptResult).slice(0, 500) })

      // 检查是否有错误
      const resultData = promptResult as { data?: unknown; error?: unknown }
      if (resultData.error) {
        log.error(`[DEBUG] Prompt returned error:`, { error: JSON.stringify(resultData.error) })
      }
      if (!resultData.data || Object.keys(resultData.data as object).length === 0) {
        log.warn(`[DEBUG] Prompt returned empty data - this might indicate a problem!`)
      }

      if (!diagnosticTimer) {
        diagnosticTimer = setTimeout(async () => {
          if (cleanedUp || abortController.signal.aborted) return
          if (sessionEventCount > 0 || mappedEventCount > 0) return
          log.warn('[DEBUG] No session events after 4s, polling session messages...')
          try {
            const messagesResult = await client.session.messages({
              path: { id: sessionId },
              query: { directory: repoRoot }
            })
            if (messagesResult.error) {
              log.warn('[DEBUG] session.messages error', {
                error: JSON.stringify(messagesResult.error).slice(0, 500)
              })
              return
            }
            const messages = messagesResult.data ?? []
            log.info('[DEBUG] session.messages count', { count: messages.length })
            const latestAssistant = [...messages].reverse().find((msg) => msg?.info?.role === 'assistant')
            if (!latestAssistant) return
            const text = (latestAssistant.parts ?? [])
              .filter((part) => part?.type === 'text' && typeof part.text === 'string')
              .map((part) => part.text)
              .join('')
            log.info('[DEBUG] session.messages latest assistant', {
              hasError: !!latestAssistant.info?.error,
              textLength: text.length,
              completed: latestAssistant.info?.time?.completed
            })
            if (latestAssistant.info?.error) {
              log.warn('[DEBUG] session.messages assistant error', {
                error: JSON.stringify(latestAssistant.info?.error).slice(0, 500)
              })
            }
          } catch (diagError) {
            log.warn('[DEBUG] session.messages poll failed', { error: String(diagError) })
          }
        }, 4000)
      }
    } catch (promptError) {
      log.error('[DEBUG] Failed to send prompt:', promptError as Record<string, unknown>)
      cleanup(1, null)
      throw promptError
    }
  } catch (error) {
    runningSessions.delete(traceId)
    log.error('Failed to start OpenCode session:', error as Record<string, unknown>)
    dispatchEvent(targetContentsId, {
      type: 'error',
      traceId,
      code: 'RUNNER_ERROR',
      message: error instanceof Error ? error.message : 'Failed to start OpenCode session'
    })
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
