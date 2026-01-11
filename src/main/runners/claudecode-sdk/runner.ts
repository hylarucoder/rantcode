/**
 * Claude Code SDK Runner
 *
 * 基于官方 @anthropic-ai/claude-agent-sdk 的实现
 * 相比 CLI spawn 方式，提供更好的类型安全和更丰富的功能
 */
import type {
  HookCallback,
  Options,
  PreToolUseHookInput,
  SDKMessage
} from '@anthropic-ai/claude-agent-sdk'
import { query } from '@anthropic-ai/claude-agent-sdk'
import { randomUUID } from 'node:crypto'

import { CLAUDE_VENDOR_CONFIGS } from '@shared/config/claudeVendors'
import type { ClaudeVendorTestResult } from '@shared/orpc/schemas'
import type { Runner } from '@shared/runners'
import type { RunnerRunOptions } from '@shared/types/webui'
import { buildEnvWithPath } from '@shared/utils/env'

import { notify } from '../../notifyBridge'
import { resolveVaultRoot } from '../../services/vaults'
import { readClaudeTokens, type ClaudeTokens } from '../../settings/tokens'
import { findExecutable, RUNNER_CONFIGS } from '../detect'
import { parseAgentTrace } from '../../lib/logParsers'

// dispatchEvent 绑定 'codex' topic
function dispatchEvent(
  contentsId: number,
  payload: Parameters<typeof notify<'codex'>>[2]
): void {
  notify('codex', contentsId, payload)
}

// 正在运行的查询，用于取消操作
const runningQueries = new Map<
  string,
  {
    abortController: AbortController
    query: ReturnType<typeof query>
  }
>()

// 累积的日志，用于在完成时解析
const accumulatedLogs = new Map<string, string[]>()

const SDK_TEST_TIMEOUT_MS = 10000

/**
 * 记录 SDK 日志并派发到前端
 */
function recordSDKLog(targetId: number, traceId: string, message: SDKMessage): void {
  const logLine = JSON.stringify(message)
  const logs = accumulatedLogs.get(traceId) || []
  logs.push(logLine)
  accumulatedLogs.set(traceId, logs)

  dispatchEvent(targetId, {
    type: 'log',
    traceId,
    stream: 'stdout',
    data: logLine + '\n'
  })
}

/**
 * 工具调用审计日志钩子
 * 记录所有 PreToolUse 事件，方便调试和追踪
 */
const auditLogger: HookCallback = async function (input, _toolUseId, { signal: _signal }) {
  if (input.hook_event_name === 'PreToolUse') {
    const preInput = input as PreToolUseHookInput
    const toolInput = preInput.tool_input as { command?: string; content?: string } | undefined

    let inputSummary = ''
    if (toolInput?.command) {
      inputSummary = `command: ${toolInput.command.slice(0, 100)}`
    } else if (toolInput?.content) {
      inputSummary = `content: ${toolInput.content.slice(0, 50)}...`
    }

    console.log(
      `[rantnote][audit] ${new Date().toISOString()} - Tool: ${preInput.tool_name}${inputSummary ? ` | ${inputSummary}` : ''}`
    )
  }
  return {} // 允许操作继续
}

/**
 * 查找 node 可执行文件并构建扩展的 PATH
 * Electron 应用的 PATH 通常不完整，需要确保 node 可用
 */
async function buildExtendedPath(): Promise<string> {
  const homeDir = process.env.HOME || process.env.USERPROFILE || ''
  const existingPath = process.env.PATH || ''
  const delimiter = process.platform === 'win32' ? ';' : ':'
  const isWin = process.platform === 'win32'

  // 常见的 node 安装路径
  const nodePaths: string[] = []
  if (homeDir) {
    // volta
    nodePaths.push(`${homeDir}/.volta/bin`)
    // homebrew on macOS
    nodePaths.push('/opt/homebrew/bin')
    nodePaths.push('/usr/local/bin')
    // asdf
    nodePaths.push(`${homeDir}/.asdf/shims`)
    // 通用 local bin
    nodePaths.push(`${homeDir}/.local/bin`)
    // nvm - 尝试找到当前版本
    const nvmDir = `${homeDir}/.nvm/versions/node`
    try {
      const { readdirSync } = await import('node:fs')
      const versions = readdirSync(nvmDir)
        .filter((v) => v.startsWith('v'))
        .sort()
        .reverse()
      if (versions.length > 0) {
        nodePaths.push(`${nvmDir}/${versions[0]}/bin`)
      }
    } catch {
      /* nvm not installed */
    }

    // fnm - 动态路径，尝试找到活跃的 multishell
    const fnmDir = `${homeDir}/.local/state/fnm_multishells`
    try {
      const { readdirSync, statSync } = await import('node:fs')
      const shells = readdirSync(fnmDir)
        .map((name) => ({ name, mtime: statSync(`${fnmDir}/${name}`).mtime.getTime() }))
        .sort((a, b) => b.mtime - a.mtime)
      if (shells.length > 0) {
        nodePaths.push(`${fnmDir}/${shells[0].name}/bin`)
      }
    } catch {
      /* fnm not installed */
    }
  }

  // 添加 /usr/bin 作为后备
  nodePaths.push('/usr/bin')

  // 验证哪些路径包含 node
  const validNodePaths: string[] = []
  const nodeNames = isWin ? ['node.exe', 'node.cmd', 'node'] : ['node']
  const { accessSync, constants: fsConstants } = await import('node:fs')
  const path = await import('node:path')

  for (const dir of nodePaths) {
    for (const nodeName of nodeNames) {
      try {
        accessSync(path.join(dir, nodeName), fsConstants.X_OK)
        validNodePaths.push(dir)
        break
      } catch {
        /* not found */
      }
    }
  }

  // 合并路径，优先使用找到 node 的路径
  const allPaths = [...validNodePaths, ...existingPath.split(delimiter)].filter(Boolean)
  // 去重
  const uniquePaths = [...new Set(allPaths)]

  return uniquePaths.join(delimiter)
}

/**
 * 构建 SDK Options
 */
async function buildSDKOptions(
  runner: Runner,
  repoRoot: string,
  contextId?: string
): Promise<Options> {
  const runnerConfig = RUNNER_CONFIGS[runner]

  // 构建环境变量，继承当前进程环境并扩展 PATH
  const extendedPath = await buildExtendedPath()
  const delimiter = process.platform === 'win32' ? ';' : ':'
  const extraPaths = extendedPath.split(delimiter).filter(Boolean)
  const env = buildEnvWithPath(extraPaths) as Record<string, string>

  // 设置 base URL（用于第三方供应商）
  const customEnv: Record<string, string> = {}
  if (runnerConfig.baseUrl) {
    customEnv.ANTHROPIC_BASE_URL = runnerConfig.baseUrl
  }

  // 读取并设置 API token
  if (runnerConfig.tokenEnvKey) {
    const tokens = await readClaudeTokens()
    const tokenValue = tokens[runnerConfig.tokenEnvKey as keyof ClaudeTokens]
    if (tokenValue) {
      customEnv.ANTHROPIC_API_KEY = tokenValue
      customEnv.ANTHROPIC_AUTH_TOKEN = tokenValue
    }
  }

  // 合并自定义环境变量
  Object.assign(env, customEnv)

  // 尝试找到 claude 可执行文件路径
  let pathToClaudeCodeExecutable: string | undefined
  try {
    pathToClaudeCodeExecutable = await findExecutable(runner)
    console.log(`[rantnote][${runner}] Found executable: ${pathToClaudeCodeExecutable}`)
  } catch (err) {
    console.error(`[rantnote][${runner}] Failed to find executable:`, err)
    // 如果找不到，让 SDK 使用默认路径
  }

  // 获取模型配置（从 CLAUDE_VENDOR_CONFIGS 读取）
  let modelPrimary: string | undefined
  const vendorKey = runnerConfig.tokenEnvKey as keyof typeof CLAUDE_VENDOR_CONFIGS | undefined
  if (vendorKey && vendorKey in CLAUDE_VENDOR_CONFIGS) {
    modelPrimary = CLAUDE_VENDOR_CONFIGS[vendorKey].models.primary
    console.log(`[rantnote][${runner}] Using model: ${modelPrimary}`)
  }

  const options: Options = {
    cwd: repoRoot,
    env,
    pathToClaudeCodeExecutable,
    permissionMode: 'bypassPermissions', // 等同于 --dangerously-skip-permissions
    includePartialMessages: true, // 启用流式部分消息
    maxTurns: 250, // 允许更长的对话回合
    settingSources: ['user', 'project'], // 从文件系统加载 Skills（~/.claude 和 .claude）
    // 模型配置（直接传给 SDK，而非通过环境变量）
    ...(modelPrimary && { model: modelPrimary }),
    // 工具调用审计钩子
    hooks: {
      PreToolUse: [{ hooks: [auditLogger] }]
    }
  }

  // 如果有 contextId，恢复会话
  if (contextId) {
    options.resume = contextId
  }

  return options
}

// ============ 辅助函数：处理单条 SDK 消息 ============
function processSDKMessage(
  targetId: number,
  traceId: string,
  message: SDKMessage,
  contextIdRef: { current: string | undefined }
): void {
  recordSDKLog(targetId, traceId, message)

  // ======== 1. system 消息 (init) ========
  if (message.type === 'system') {
    // 提取 session_id 作为 contextId
    if ('session_id' in message && message.session_id && !contextIdRef.current) {
      contextIdRef.current = message.session_id as string
      dispatchEvent(targetId, {
        type: 'context',
        traceId,
        contextId: contextIdRef.current
      })
    }

    // 发送 system 消息（包含 tools 等初始化信息）
    const subtype = 'subtype' in message ? (message.subtype as string) : undefined
    dispatchEvent(targetId, {
      type: 'claude_message',
      traceId,
      messageType: 'system',
      content: subtype === 'init' ? `Session initialized` : undefined,
      raw: message
    })
    return
  }

  // ======== 2. assistant 消息 ========
  if (message.type === 'assistant' && 'message' in message) {
    const content = (message.message as { content?: unknown[] })?.content
    if (Array.isArray(content)) {
      // 提取文本内容
      const textParts: string[] = []

      for (const block of content) {
        if (typeof block === 'object' && block !== null) {
          // 文本块
          if ('text' in block && typeof (block as { text?: string }).text === 'string') {
            textParts.push((block as { text: string }).text)
          }
        }
      }

      // 发送文本事件
      if (textParts.length > 0) {
        dispatchEvent(targetId, {
          type: 'text',
          traceId,
          text: textParts.join('\n'),
          delta: false
        })
      }

      // 发送 assistant 消息（包含 tool_calls 信息）
      dispatchEvent(targetId, {
        type: 'claude_message',
        traceId,
        messageType: 'assistant',
        content: textParts.length > 0 ? textParts.join('\n') : undefined,
        raw: message
      })
    }
    return
  }

  // ======== 3. result 消息 ========
  if (message.type === 'result') {
    const resultText = 'result' in message ? (message.result as string) : undefined
    const subtype = 'subtype' in message ? (message.subtype as string) : undefined
    const totalCost = 'total_cost_usd' in message ? (message.total_cost_usd as number) : undefined

    // 发送文本事件（如果有 result 内容）
    if (resultText) {
      dispatchEvent(targetId, {
        type: 'text',
        traceId,
        text: resultText,
        delta: false
      })
    }

    // 发送 result 消息（包含 subtype 和 cost）
    dispatchEvent(targetId, {
      type: 'claude_message',
      traceId,
      messageType: 'result',
      content: resultText || (subtype === 'success' ? 'Completed successfully' : `Status: ${subtype}`),
      raw: message
    })

    // 日志中记录费用信息
    if (totalCost !== undefined) {
      console.log(`[rantnote] Result cost: $${totalCost.toFixed(4)} USD`)
    }
    return
  }

  // ======== 4. 其他消息类型（user 等） ========
  const messageType = message.type as 'init' | 'assistant' | 'result' | 'user' | 'system' | string
  if (['init', 'user'].includes(messageType)) {
    dispatchEvent(targetId, {
      type: 'claude_message',
      traceId,
      messageType: messageType as 'init' | 'user',
      raw: message
    })
  }
}

// ============ 辅助函数：处理 SDK 完成 ============
function handleSDKComplete(
  targetId: number,
  traceId: string,
  startedAt: number,
  error?: Error
): void {
  const isAborted =
    error instanceof Error && (error.name === 'AbortError' || error.message.includes('aborted'))

  // 解析累积的日志并发送 trace 事件
  const logs = accumulatedLogs.get(traceId) || []
  if (logs.length > 0) {
    const rawText = logs.join('\n')
    const sessions = parseAgentTrace(rawText)
    dispatchEvent(targetId, {
      type: 'trace',
      traceId,
      sessions
    })
  }
  // 清理累积的日志
  accumulatedLogs.delete(traceId)

  if (isAborted) {
    dispatchEvent(targetId, {
      type: 'exit',
      traceId,
      code: 130, // SIGINT
      signal: 'SIGINT',
      durationMs: Date.now() - startedAt
    })
  } else {
    if (error) {
      dispatchEvent(targetId, {
        type: 'error',
        traceId,
        message: error.message
      })
    }
    dispatchEvent(targetId, {
      type: 'exit',
      traceId,
      code: error ? 1 : 0,
      signal: null,
      durationMs: Date.now() - startedAt
    })
  }
}

/**
 * 使用 SDK 流式运行 Claude Code
 */
export async function runClaudeCodeSDKStreaming(
  targetContentsId: number,
  payload: RunnerRunOptions
): Promise<{ traceId: string }> {
  const prompt = payload?.prompt?.trim()
  if (!prompt) {
    throw new Error('Prompt is required to run Claude Code')
  }

  const traceId =
    typeof payload?.traceId === 'string' && payload.traceId.length > 0
      ? payload.traceId
      : randomUUID()

  const vaultId = payload?.vaultId
  if (!vaultId) {
    throw new Error('vaultId is required to run Claude Code')
  }

  const repoRoot = await resolveVaultRoot(vaultId)
  const runner = payload.runner as Runner

  const abortController = new AbortController()
  const options = await buildSDKOptions(runner, repoRoot, payload.contextId)
  options.abortController = abortController

  const startedAt = Date.now()

  // 发送开始事件
  dispatchEvent(targetContentsId, {
    type: 'start',
    traceId,
    command: ['claude-agent-sdk', runner],
    cwd: repoRoot
  })

  console.log(`[rantnote][${runner}] SDK query started, cwd: ${repoRoot}`)

  try {
    const q = query({
      prompt,
      options
    })

    // 保存查询引用，用于取消
    runningQueries.set(traceId, { abortController, query: q })

    // 异步处理消息流
    void (async () => {
      const contextIdRef = { current: undefined as string | undefined }
      let streamError: Error | undefined

      try {
        for await (const message of q) {
          processSDKMessage(targetContentsId, traceId, message, contextIdRef)
        }
      } catch (error) {
        streamError = error as Error
      }

      runningQueries.delete(traceId)
      handleSDKComplete(targetContentsId, traceId, startedAt, streamError)
    })()
  } catch (error) {
    runningQueries.delete(traceId)
    dispatchEvent(targetContentsId, {
      type: 'error',
      traceId,
      message: error instanceof Error ? error.message : 'Failed to start Claude Code SDK'
    })
    throw error
  }

  return { traceId }
}

/**
 * 取消正在运行的 SDK 查询
 */
export function cancelClaudeCodeSDK(traceId: string): { ok: boolean } {
  const running = runningQueries.get(traceId)
  if (!running) return { ok: false }

  try {
    running.abortController.abort()
    runningQueries.delete(traceId)
    return { ok: true }
  } catch {
    return { ok: false }
  }
}

function extractAssistantText(message: SDKMessage): string | undefined {
  if (message.type !== 'assistant' || !('message' in message)) return undefined

  const content = (message.message as { content?: unknown[] })?.content
  if (!Array.isArray(content)) return undefined

  const textParts: string[] = []
  for (const block of content) {
    if (typeof block === 'object' && block !== null) {
      if ('text' in block && typeof (block as { text?: string }).text === 'string') {
        textParts.push((block as { text: string }).text)
      }
    }
  }

  return textParts.length > 0 ? textParts.join('\n') : undefined
}

function isAbortError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === 'AbortError' || error.message.includes('aborted'))
  )
}

export async function runClaudeCodeSDKTest(input: {
  runner: Runner
  repoRoot: string
  prompt: string
  modelOverride?: string
  tokenOverride?: string
}): Promise<ClaudeVendorTestResult> {
  const abortController = new AbortController()
  const options = await buildSDKOptions(input.runner, input.repoRoot)
  options.abortController = abortController
  options.maxTurns = 8
  options.env = options.env ?? {}

  if (input.modelOverride) {
    options.model = input.modelOverride
  }

  if (input.tokenOverride) {
    options.env.ANTHROPIC_API_KEY = input.tokenOverride
    options.env.ANTHROPIC_AUTH_TOKEN = input.tokenOverride
  }

  let resultText: string | undefined
  let lastAssistantText: string | undefined

  const timer = setTimeout(() => abortController.abort(), SDK_TEST_TIMEOUT_MS)

  try {
    const q = query({
      prompt: input.prompt,
      options
    })

    for await (const message of q) {
      const assistantText = extractAssistantText(message)
      if (assistantText) {
        lastAssistantText = assistantText
      }

      if (
        message.type === 'result' &&
        'result' in message &&
        typeof message.result === 'string'
      ) {
        resultText = message.result
      }
    }
  } catch (error) {
    if (isAbortError(error)) {
      return { ok: false, error: '测试超时' }
    }
    return { ok: false, error: error instanceof Error ? error.message : '测试失败' }
  } finally {
    clearTimeout(timer)
  }

  const output = resultText || lastAssistantText
  if (!output) {
    return { ok: false, error: '未收到输出' }
  }

  return {
    ok: true,
    output
  }
}
