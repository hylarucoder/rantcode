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
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { constants as fsConstants } from 'node:fs'
import * as fs from 'node:fs/promises'
import { z } from 'zod'

import { CLAUDE_VENDOR_CONFIGS } from '@shared/config/claudeVendors'
import { PROCESS_KILL_TIMEOUT } from '@shared/config/constants'
import { claudeVendorRunInputSchema } from '@shared/orpc/schemas'
import type { Runner } from '@shared/runners'
import type { RunnerRunOptions } from '@shared/types/webui'
import { buildEnvWithPath } from '@shared/utils/env'

import { notify } from '../../notifyBridge'
import { resolveVaultRoot } from '../../services/vaults'
import { readClaudeTokens, type ClaudeTokens } from '../../settings/tokens'
import { findExecutable, RUNNER_CONFIGS } from '../detect'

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
      const toolCalls: string[] = []

      for (const block of content) {
        if (typeof block === 'object' && block !== null) {
          // 文本块
          if ('text' in block && typeof (block as { text?: string }).text === 'string') {
            textParts.push((block as { text: string }).text)
          }
          // 工具调用块
          if ('name' in block && typeof (block as { name?: string }).name === 'string') {
            toolCalls.push((block as { name: string }).name)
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

  // 发送日志事件（所有消息都记录）
  dispatchEvent(targetId, {
    type: 'log',
    traceId,
    stream: 'stdout',
    data: JSON.stringify(message) + '\n'
  })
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

      try {
        for await (const message of q) {
          processSDKMessage(targetContentsId, traceId, message, contextIdRef)
        }

        // 成功完成
        runningQueries.delete(traceId)
        dispatchEvent(targetContentsId, {
          type: 'exit',
          traceId,
          code: 0,
          signal: null,
          durationMs: Date.now() - startedAt
        })
      } catch (error) {
        runningQueries.delete(traceId)
        handleSDKComplete(targetContentsId, traceId, startedAt, error as Error)
      }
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

/**
 * 测试 SDK 连接（通过检测 CLI 版本）
 */
export async function testClaudeCodeSDK(runner: Runner): Promise<{
  ok: boolean
  error?: string
  version?: string
}> {
  try {
    const pathToClaudeCodeExecutable = await findExecutable(runner)

    // SDK 本身不提供版本检测，我们使用 CLI 来检测
    const { spawn } = await import('node:child_process')
    const child = spawn(pathToClaudeCodeExecutable, ['--version'], {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, NO_COLOR: '1' }
    })

    return await new Promise(function (resolve) {
      let out = ''
      child.stdout?.setEncoding('utf8')
      child.stdout?.on('data', function (d) {
        out += String(d)
      })

      const timer = setTimeout(function () {
        try {
          child.kill()
        } catch {
          // ignore kill errors
        }
        resolve({ ok: true, version: out.trim() || undefined })
      }, PROCESS_KILL_TIMEOUT)

      child.on('close', function (code) {
        clearTimeout(timer)
        resolve({
          ok: code === 0,
          version: out.trim() || undefined,
          error: code === 0 ? undefined : `exit ${code}`
        })
      })

      child.on('error', function (e) {
        clearTimeout(timer)
        resolve({
          ok: false,
          error: e.message || 'spawn error'
        })
      })
    })
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Failed to find Claude Code executable'
    }
  }
}

// ============================================================================
// 供应商配置测试函数（用于设置页面）
// ============================================================================

export type ClaudeRunInput = z.infer<typeof claudeVendorRunInputSchema>
export interface ClaudeRunResult {
  ok: boolean
  error?: string
  output?: string
  command?: string
}

// Claude Code JSON Lines 消息类型
interface ClaudeJsonMessage {
  type?: string
  subtype?: string
  message?: {
    content?: Array<{ type: string; text?: string }>
  }
  result?: string
  session_id?: string
}

/**
 * 从 JSON Lines 输出中提取可读的文本内容
 */
function parseClaudeOutputToText(rawOutput: string): string {
  const lines = rawOutput.split(/\r?\n/)
  let resultText: string | null = null
  let lastAssistantText: string | null = null

  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) continue

    try {
      const json = JSON.parse(trimmed) as ClaudeJsonMessage

      if (json.type === 'system' && json.subtype === 'init') {
        continue
      }

      if (json.type === 'result' && json.result) {
        resultText = json.result
      } else if (json.type === 'assistant' && json.message?.content) {
        const textParts = json.message.content
          .filter((c) => c.type === 'text' && c.text)
          .map((c) => c.text)
        if (textParts.length > 0) {
          lastAssistantText = textParts.join('\n')
        }
      }
    } catch {
      // 非 JSON 行，忽略
    }
  }

  return resultText || lastAssistantText || ''
}

/**
 * 构建 Claude Code CLI 的默认参数
 */
function buildClaudeCodeArgs(extraArgs?: string[]): string[] {
  const args = Array.isArray(extraArgs)
    ? extraArgs.filter((s) => typeof s === 'string' && s.length > 0)
    : []

  if (!args.includes('--print') && !args.includes('-p')) {
    args.push('--print')
  }
  if (!args.includes('--dangerously-skip-permissions')) {
    args.unshift('--dangerously-skip-permissions')
  }
  if (!args.includes('--output-format')) {
    args.push('--output-format', 'stream-json')
  }
  if (!args.includes('--verbose')) {
    args.push('--verbose')
  }

  return args
}

/**
 * 测试 Claude 供应商配置（用于设置页面）
 */
export async function testClaudeVendor(cfg: ClaudeRunInput['config']): Promise<ClaudeRunResult> {
  try {
    await fs.access(cfg.binPath, fsConstants.X_OK)
  } catch (err) {
    const msg = (err as { message?: string })?.message || 'Binary not accessible'
    return { ok: false, error: msg }
  }

  const args = Array.isArray(cfg.args) ? cfg.args.slice() : []
  const testArgs = args.includes('--version') ? args : [...args, '--version']
  if (!testArgs.includes('--dangerously-skip-permissions')) {
    testArgs.unshift('--dangerously-skip-permissions')
  }

  const child = spawn(cfg.binPath, testArgs, {
    env: { ...process.env, ...cfg.envVars, NO_COLOR: '1' },
    stdio: ['ignore', 'pipe', 'pipe']
  })

  let out = ''
  let errOut = ''
  child.stdout?.setEncoding('utf8')
  child.stderr?.setEncoding('utf8')
  child.stdout?.on('data', function (d) {
    out += String(d)
  })
  child.stderr?.on('data', function (d) {
    errOut += String(d)
  })

  const cmdStr = [cfg.binPath, ...testArgs].join(' ')

  return await new Promise<ClaudeRunResult>(function (resolve) {
    const timer = setTimeout(function () {
      try {
        child.kill()
      } catch {
        // ignore kill errors
      }
      resolve({ ok: true, output: out || errOut, command: cmdStr })
    }, PROCESS_KILL_TIMEOUT)

    child.on('close', function (code) {
      clearTimeout(timer)
      const exitCode = code ?? 0
      resolve({
        ok: exitCode === 0,
        output: out || errOut,
        error: exitCode === 0 ? undefined : `exit ${code}`,
        command: cmdStr
      })
    })

    child.on('error', function (e) {
      clearTimeout(timer)
      resolve({
        ok: false,
        error: (e as { message?: string })?.message || 'spawn error',
        output: out || errOut,
        command: cmdStr
      })
    })
  })
}

/**
 * 执行一次性 Claude 测试（用于设置页面测试 token）
 */
export async function runClaudeOnce(input: ClaudeRunInput): Promise<ClaudeRunResult> {
  const cfg = input.config
  try {
    await fs.access(cfg.binPath, fsConstants.X_OK)
  } catch (err) {
    const msg = (err as { message?: string })?.message || 'Binary not accessible'
    return { ok: false, error: msg }
  }

  const args = buildClaudeCodeArgs(cfg.args)

  // Build final env
  const finalEnv: NodeJS.ProcessEnv = { ...process.env, ...cfg.envVars, NO_COLOR: '1' }
  const vendorKey = (cfg as { vendorKey?: string }).vendorKey
  const VENDOR_TOKEN_VARS: Record<string, string> = {
    kimi: 'KIMI_API_KEY',
    glm: 'ZHIPU_API_KEY',
    minimax: 'MINIMAX_API_KEY'
  }
  const tokenVar = VENDOR_TOKEN_VARS[vendorKey ?? ''] ?? 'ANTHROPIC_API_KEY'
  const tokenVal = finalEnv[tokenVar] as string | undefined
  if (tokenVal) {
    if (!finalEnv.ANTHROPIC_API_KEY) finalEnv.ANTHROPIC_API_KEY = tokenVal as string
    if (!finalEnv.ANTHROPIC_AUTH_TOKEN) finalEnv.ANTHROPIC_AUTH_TOKEN = tokenVal as string
  }
  if (!finalEnv.ANTHROPIC_BASE_URL && vendorKey) {
    const vendorConfig = CLAUDE_VENDOR_CONFIGS[vendorKey as keyof typeof CLAUDE_VENDOR_CONFIGS]
    if (vendorConfig) {
      finalEnv.ANTHROPIC_BASE_URL = vendorConfig.baseUrl
    }
  }
  if (cfg.modelPrimary && !finalEnv.ANTHROPIC_MODEL) finalEnv.ANTHROPIC_MODEL = cfg.modelPrimary
  if (cfg.modelFast && !finalEnv.ANTHROPIC_SMALL_FAST_MODEL)
    finalEnv.ANTHROPIC_SMALL_FAST_MODEL = cfg.modelFast

  const argv = cfg.promptMode === 'arg' ? [...args, input.prompt] : args
  const child = spawn(cfg.binPath, argv, {
    env: finalEnv,
    stdio: cfg.promptMode === 'stdin' ? ['pipe', 'pipe', 'pipe'] : ['ignore', 'pipe', 'pipe']
  })
  if (cfg.promptMode === 'stdin') {
    try {
      child.stdin?.write(input.prompt)
      child.stdin?.end()
    } catch {
      /* ignore */
    }
  }

  let rawOut = ''
  let errOut = ''
  let gotInit = false
  let gotNonInit = false

  function processOutChunk(chunk: string): void {
    const text = String(chunk)
    rawOut += text
    try {
      for (const line of text.split(/\r?\n/)) {
        const t = line.trim()
        if (!t) continue
        try {
          const json = JSON.parse(t) as { type?: string; subtype?: string }
          if (json && json.type === 'system' && json.subtype === 'init') {
            gotInit = true
            continue
          }
        } catch {
          // not JSON line
        }
        gotNonInit = true
      }
    } catch {
      /* ignore parse error */
    }
  }
  if (child.stdout) {
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', function (d) {
      processOutChunk(String(d))
    })
  }
  if (child.stderr) {
    child.stderr.setEncoding('utf8')
    child.stderr.on('data', function (d) {
      errOut += String(d)
    })
  }

  // Build printable command (mask token)
  const envAssigns: string[] = []
  if (tokenVal) {
    envAssigns.push(`ANTHROPIC_AUTH_TOKEN=******`)
  }
  if (finalEnv.ANTHROPIC_BASE_URL) {
    envAssigns.push(`ANTHROPIC_BASE_URL=${finalEnv.ANTHROPIC_BASE_URL}`)
  }
  if (finalEnv.ANTHROPIC_SMALL_FAST_MODEL) {
    envAssigns.push(`ANTHROPIC_SMALL_FAST_MODEL=${finalEnv.ANTHROPIC_SMALL_FAST_MODEL}`)
  }
  if (finalEnv.ANTHROPIC_MODEL) {
    envAssigns.push(`ANTHROPIC_MODEL=${finalEnv.ANTHROPIC_MODEL}`)
  }

  let argvPrintable: string
  if (cfg.promptMode === 'arg') {
    argvPrintable = [cfg.binPath, ...args, JSON.stringify(input.prompt)].join(' ')
  } else {
    argvPrintable = `${cfg.binPath} ${args.join(' ')} <stdin>`
  }

  const printable = `${envAssigns.join(' ')} ${argvPrintable}`.trim()
  try {
    console.log(`[claudeCode] runOnce: ${printable}`)
  } catch {
    // ignore logging errors
  }

  return await new Promise<ClaudeRunResult>(function (resolve) {
    const timer = setTimeout(function () {
      try {
        child.kill()
      } catch {
        // ignore kill errors
      }
      const onlyInit = gotInit && !gotNonInit
      const parsedOutput = parseClaudeOutputToText(rawOut)
      resolve({
        ok: !onlyInit,
        error: onlyInit
          ? '在 10s 内没有在 init 之后产生输出，可能是 Token 无效或网络阻塞。'
          : undefined,
        output: parsedOutput || errOut,
        command: printable
      })
    }, 10000)

    child.on('close', function (code) {
      clearTimeout(timer)
      const onlyInit = gotInit && !gotNonInit
      const ok = (code ?? 0) === 0 && !onlyInit
      const parsedOutput = parseClaudeOutputToText(rawOut)

      let errorMessage: string | undefined
      if (!ok) {
        if (onlyInit) {
          errorMessage = 'init 之后无输出（可能凭证错误）'
        } else {
          errorMessage = `exit ${code}`
        }
      }

      resolve({
        ok,
        output: parsedOutput || errOut,
        error: errorMessage,
        command: printable
      })
    })

    child.on('error', function (e) {
      clearTimeout(timer)
      const parsedOutput = parseClaudeOutputToText(rawOut)
      resolve({
        ok: false,
        error: (e as { message?: string })?.message || 'spawn error',
        output: parsedOutput || errOut,
        command: printable
      })
    })
  })
}
