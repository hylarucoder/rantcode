import type { ChildProcessWithoutNullStreams } from 'node:child_process'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'

import { BrowserWindow, Notification, webContents } from 'electron'
import type { WebContents } from 'electron'

import { isOpenCodeRunner } from '@shared/runners'
import type { RunnerEvent, RunnerRunOptions } from '@shared/types/webui'
import { buildEnvWithCustom } from '@shared/utils/env'
import { isErrorLike } from '@shared/utils/errorLike'

import { notify } from '../../notifyBridge'
import { loggerService } from '../../services/loggerService'
import { resolveVaultRoot } from '../../services/vaults'
import { cancelOpenCodeSDK, runOpenCodeSDKStreaming } from '../opencode-sdk'
import { findExecutable, RUNNER_CONFIGS } from '../detect'
import { buildCodexArgs } from './cli'

// Helper to dispatch runner events
function notifyRunner(
  contentsId: number,
  payload: Parameters<typeof notify<'runner'>>[2]
): void {
  notify('runner', contentsId, payload)
}

const log = loggerService.child('codex-runner')

type ExecRunner = NonNullable<RunnerRunOptions['runner']>

const runningProcesses = new Map<string, ChildProcessWithoutNullStreams>()

interface CodexJobState {
  stderrBuffer: string
  stdoutLineBuffer: string
  stderrLineBuffer: string
  /** Runner CLI 上下文标识 */
  contextId?: string
}

const jobStates = new Map<string, CodexJobState>()

function getWebContents(targetId: number): WebContents | null {
  const contents = webContents.fromId(targetId)
  return contents ?? null
}

function notifyRunResult(
  targetId: number,
  options: { ok: boolean; durationMs?: number; code?: number; cwd?: string }
): void {
  try {
    // Show system notification only when the target window is not focused (background)
    const contents = getWebContents(targetId)
    let isFocused = false
    try {
      const win = contents ? BrowserWindow.fromWebContents(contents) : null
      isFocused = !!(win && win.isVisible() && win.isFocused())
    } catch {
      // noop
    }
    if (isFocused) return

    const ok = options.ok
    const title = ok ? '执行完成' : '执行失败'
    const parts: string[] = []
    if (typeof options.durationMs === 'number') parts.push(`${options.durationMs}ms`)
    if (!ok && typeof options.code === 'number') parts.push(`exit ${options.code}`)
    if (options.cwd) parts.push(options.cwd)
    const body = parts.filter(Boolean).join(' · ')
    const notification = new Notification({ title, body, silent: false })
    notification.on('click', function () {
      const c = getWebContents(targetId)
      c?.focus()
    })
    notification.show()
  } catch {
    // ignored - notification failures in headless/test environments
  }
}

// ============ 辅助函数：构建环境变量 ============
function buildRunnerEnv(runner: ExecRunner, _payload: RunnerRunOptions): NodeJS.ProcessEnv {
  const runnerConfig = RUNNER_CONFIGS[runner]
  const customEnv: Record<string, string> = {}
  if (runnerConfig.baseUrl) {
    customEnv.ANTHROPIC_BASE_URL = runnerConfig.baseUrl
  }
  return buildEnvWithCustom(customEnv)
}

// ============ 辅助函数：日志输出 ============
function logSpawnCommand(runner: ExecRunner, bin: string, args: string[], repoRoot: string): void {
  const cmdStr = [bin, ...args].join(' ')
  log.info('spawn', { runner, command: cmdStr, cwd: repoRoot })
}

// ============ 辅助函数：提取上下文标识 ============
function extractContextId(stderrBuffer: string): string | undefined {
  const match = stderrBuffer.match(/session id:\s*([0-9a-fA-F-]+)/i)
  return match?.[1]
}

// ============ 辅助函数：发送日志行 ============
function dispatchLogLines(
  targetId: number,
  traceId: string,
  stream: 'stdout' | 'stderr',
  lines: string[]
): void {
  for (const line of lines) {
    const text = line + '\n'
    notifyRunner(targetId, {
      type: 'log',
      traceId,
      stream,
      data: text
    })
  }
}

// ============ 辅助函数：处理 stdout 数据 ============
function handleStdoutData(
  targetId: number,
  traceId: string,
  chunk: string,
  state: CodexJobState | undefined
): void {
  if (!state) {
    notifyRunner(targetId, { type: 'log', traceId, stream: 'stdout', data: chunk })
    return
  }

  const buffer = state.stdoutLineBuffer + chunk
  const lines = buffer.split(/\r?\n/)
  state.stdoutLineBuffer = lines.pop() ?? ''
  dispatchLogLines(targetId, traceId, 'stdout', lines)
}

// ============ 辅助函数：处理 stderr 数据 ============
function handleStderrData(
  targetId: number,
  traceId: string,
  _runner: ExecRunner,
  chunk: string,
  state: CodexJobState | undefined
): void {
  if (!state) {
    notifyRunner(targetId, { type: 'log', traceId, stream: 'stderr', data: chunk })
    return
  }

  // 提取上下文标识
  if (!state.contextId) {
    state.stderrBuffer += chunk
    const contextId = extractContextId(state.stderrBuffer)
    if (contextId) {
      state.contextId = contextId
      notifyRunner(targetId, { type: 'context', traceId, contextId } as RunnerEvent)
    }
  }

  // 发送日志行
  const buffer = state.stderrLineBuffer + chunk
  const lines = buffer.split(/\r?\n/)
  state.stderrLineBuffer = lines.pop() ?? ''
  dispatchLogLines(targetId, traceId, 'stderr', lines)
}

// ============ 辅助函数：处理进程关闭 ============
function handleProcessClose(
  targetId: number,
  traceId: string,
  _runner: ExecRunner,
  code: number | null,
  signal: string | null,
  startedAt: number,
  repoRoot: string
): void {
  const state = jobStates.get(traceId)

  // 刷新剩余的日志行
  if (state) {
    if (state.stdoutLineBuffer) {
      notifyRunner(targetId, {
        type: 'log',
        traceId,
        stream: 'stdout',
        data: state.stdoutLineBuffer
      })
    }
    if (state.stderrLineBuffer) {
      notifyRunner(targetId, {
        type: 'log',
        traceId,
        stream: 'stderr',
        data: state.stderrLineBuffer
      })
    }
  }

  runningProcesses.delete(traceId)
  jobStates.delete(traceId)

  const durationMs = Date.now() - startedAt
  notifyRunner(targetId, { type: 'exit', traceId, code, signal, durationMs })
  notifyRunResult(targetId, {
    ok: (code ?? 1) === 0,
    durationMs,
    code: code ?? undefined,
    cwd: repoRoot
  })
}

export async function runCodex(
  targetContentsId: number,
  payload: RunnerRunOptions
): Promise<{ traceId: string }> {
  const prompt = payload?.prompt?.trim()
  if (!prompt) {
    throw new Error('Prompt is required to run codex')
  }

  const runner: ExecRunner = (payload.runner as ExecRunner) ?? 'codex'

  // 所有 opencode 相关 runner 都使用 OpenCode SDK 模式
  if (isOpenCodeRunner(runner)) {
    return runOpenCodeSDKStreaming(targetContentsId, payload)
  }

  // 以下是 Codex / kimi-cli 原生 CLI 逻辑
  const traceId =
    typeof payload?.traceId === 'string' && payload.traceId.length > 0
      ? payload.traceId
      : randomUUID()

  const vaultId = payload?.vaultId
  if (!vaultId) {
    throw new Error('vaultId is required to run codex')
  }

  const repoRoot = await resolveVaultRoot(vaultId)
  const bin = await findExecutable(runner)

  let args: string[]
  if (runner === 'codex') {
    args = buildCodexArgs({ extraArgs: payload?.extraArgs, contextId: payload?.contextId })
  } else if (Array.isArray(payload?.extraArgs)) {
    args = payload!.extraArgs!.filter(function (s) {
      return typeof s === 'string' && s.length > 0
    })
  } else {
    args = []
  }

  // 构建环境变量
  const env = buildRunnerEnv(runner, payload)

  // 打印命令日志
  logSpawnCommand(runner, bin, args, repoRoot)

  const child = spawn(bin, args, {
    cwd: repoRoot,
    env,
    stdio: 'pipe'
  })

  // 初始化任务状态
  jobStates.set(traceId, {
    stderrBuffer: '',
    stdoutLineBuffer: '',
    stderrLineBuffer: '',
    contextId: payload.contextId
  })
  runningProcesses.set(traceId, child)

  const startedAt = Date.now()
  notifyRunner(targetContentsId, {
    type: 'start',
    traceId,
    command: [bin, ...args],
    cwd: repoRoot
  })

  // 设置 stdout 事件监听
  child.stdout.setEncoding('utf8')
  child.stdout.on('data', function (chunk: string) {
    const state = jobStates.get(traceId)
    handleStdoutData(targetContentsId, traceId, chunk.toString(), state)
  })

  // 设置 stderr 事件监听
  child.stderr.setEncoding('utf8')
  child.stderr.on('data', function (chunk: string) {
    const state = jobStates.get(traceId)
    handleStderrData(targetContentsId, traceId, runner, chunk.toString(), state)
  })

  // 设置错误事件监听
  child.on('error', function (error) {
    notifyRunner(targetContentsId, {
      type: 'error',
      traceId,
      code: 'RUNNER_ERROR',
      message: isErrorLike(error) ? error.message : `${runner} process error`
    })
    notifyRunResult(targetContentsId, {
      ok: false,
      durationMs: undefined,
      code: undefined,
      cwd: repoRoot
    })
  })

  // 设置关闭事件监听
  child.on('close', function (code, signal) {
    handleProcessClose(targetContentsId, traceId, runner, code, signal, startedAt, repoRoot)
  })

  // 写入提示词
  try {
    child.stdin.write(prompt)
    child.stdin.end()
  } catch (err) {
    notifyRunner(targetContentsId, {
      type: 'error',
      traceId,
      code: 'RUNNER_ERROR',
      message: err instanceof Error ? err.message : `Failed to pass prompt to ${runner}`
    })
    try {
      child.kill()
    } catch {
      // ignored - process may already be dead
    }
  }

  return { traceId }
}

export function cancelCodex(traceId: string): { ok: boolean } {
  // 先尝试在 codex / kimi-cli 进程中取消
  const child = runningProcesses.get(traceId)
  if (child) {
    try {
      const killed = child.kill()
      return { ok: killed }
    } catch {
      return { ok: false }
    }
  }

  // 尝试在 OpenCode SDK runner 中取消
  return cancelOpenCodeSDK(traceId)
}
