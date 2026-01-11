/**
 * Spawn 工具函数
 * 提供带超时和输出收集的 spawn 封装
 */
import { spawn } from 'node:child_process'
import { buildEnv } from '@shared/utils/env'
import { PROCESS_KILL_TIMEOUT } from '@shared/config/constants'
import { loggerService } from '../../services/loggerService'

const log = loggerService.child('spawnUtils')

export interface SpawnWithTimeoutOptions {
  /** 超时时间（毫秒），默认使用 PROCESS_KILL_TIMEOUT */
  timeoutMs?: number
  /** 环境变量 */
  env?: NodeJS.ProcessEnv
  /** 工作目录 */
  cwd?: string
}

export interface SpawnWithTimeoutResult {
  stdout: string
  stderr: string
  code: number | null
  timedOut: boolean
}

/**
 * 带超时的 spawn 封装
 * 自动收集 stdout/stderr，超时自动 kill 进程
 */
export async function spawnWithTimeout(
  bin: string,
  args: string[],
  options: SpawnWithTimeoutOptions = {}
): Promise<SpawnWithTimeoutResult> {
  const { timeoutMs = PROCESS_KILL_TIMEOUT, env, cwd } = options

  return new Promise((resolve) => {
    const child = spawn(bin, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: env ?? buildEnv(),
      cwd
    })

    let stdout = ''
    let stderr = ''
    let timedOut = false

    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (d) => (stdout += String(d)))
    child.stderr.on('data', (d) => (stderr += String(d)))

    const timer = setTimeout(() => {
      timedOut = true
      try {
        child.kill()
      } catch (err) {
        log.debug('kill-process-failed', { bin, args, error: err })
      }
    }, timeoutMs)

    child.on('close', (code) => {
      clearTimeout(timer)
      resolve({
        stdout: stdout.trim(),
        stderr: stderr.trim(),
        code,
        timedOut
      })
    })

    child.on('error', (err) => {
      clearTimeout(timer)
      log.debug('spawn-error', { bin, args, error: err })
      resolve({
        stdout: stdout.trim(),
        stderr: stderr.trim(),
        code: null,
        timedOut: false
      })
    })
  })
}

/**
 * 用于获取版本号的便捷函数
 * 尝试多种常见参数格式
 */
export async function getVersionWithFallback(
  bin: string,
  options?: SpawnWithTimeoutOptions
): Promise<string | undefined> {
  const tryArgsList: string[][] = [['--version'], ['version'], ['-v']]

  for (const args of tryArgsList) {
    const result = await spawnWithTimeout(bin, args, options)
    const text = result.stdout || result.stderr
    if (text) return text
  }

  return undefined
}
