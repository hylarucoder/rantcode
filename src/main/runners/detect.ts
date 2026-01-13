import { constants as fsConstants } from 'node:fs'
import fs from 'node:fs/promises'
import path from 'node:path'

import { CLAUDE_VENDOR_CONFIGS } from '@shared/config/claudeVendors'
import type { Runner } from '@shared/runners'

import { getVersionWithFallback } from './utils/spawnUtils'

export type { Runner }

/** Runner 配置：二进制文件候选、环境变量覆盖、显示名称、API 基础 URL */
interface RunnerConfig {
  binaries: string[]
  envOverride: string
  displayName: string
  baseUrl?: string
  tokenEnvKey?: string
}

const isWin = process.platform === 'win32'

/**
 * OpenCode 相关 runner 不需要 binary 配置
 * 它们使用 OpenCode SDK 的 Client-Server 模式
 */
const OPENCODE_RUNNER_CONFIG: RunnerConfig = {
  binaries: [],
  envOverride: '',
  displayName: 'OpenCode',
  tokenEnvKey: 'official'
}

const RUNNER_CONFIGS: Record<Runner, RunnerConfig> = {
  codex: {
    binaries: isWin
      ? ['codex.exe', 'openai-codex.exe', 'codex', 'openai-codex']
      : ['codex', 'openai-codex'],
    envOverride: 'CODEX_BIN',
    displayName: 'Codex'
  },
  // OpenCode SDK runners - 使用 Client-Server 模式，不需要本地二进制
  'opencode': {
    ...OPENCODE_RUNNER_CONFIG,
    displayName: 'OpenCode',
    tokenEnvKey: 'official'
  },
  'opencode-glm': {
    ...OPENCODE_RUNNER_CONFIG,
    displayName: 'OpenCode (GLM)',
    baseUrl: CLAUDE_VENDOR_CONFIGS.glm.baseUrl,
    tokenEnvKey: CLAUDE_VENDOR_CONFIGS.glm.tokenEnvKey
  },
  'opencode-kimi': {
    ...OPENCODE_RUNNER_CONFIG,
    displayName: 'OpenCode (Kimi)',
    baseUrl: CLAUDE_VENDOR_CONFIGS.kimi.baseUrl,
    tokenEnvKey: CLAUDE_VENDOR_CONFIGS.kimi.tokenEnvKey
  },
  'opencode-minimax': {
    ...OPENCODE_RUNNER_CONFIG,
    displayName: 'OpenCode (Minimax)',
    baseUrl: CLAUDE_VENDOR_CONFIGS.minimax.baseUrl,
    tokenEnvKey: CLAUDE_VENDOR_CONFIGS.minimax.tokenEnvKey
  },
  'kimi-cli': {
    binaries: isWin
      ? ['kimi-cli.exe', 'kimi.exe', 'moonshot.exe', 'kimi-cli', 'kimi', 'moonshot']
      : ['kimi-cli', 'kimi', 'moonshot'],
    envOverride: 'KIMI_CLI_BIN',
    displayName: 'Kimi CLI'
  }
}

export { RUNNER_CONFIGS }

export interface DetectResult {
  name: Runner
  executablePath?: string
  version?: string
}

export async function findExecutable(runner: Runner): Promise<string> {
  const config = RUNNER_CONFIGS[runner]

  // OpenCode runners 不需要本地二进制
  if (runner.startsWith('opencode')) {
    throw new Error(`${config.displayName} uses OpenCode SDK and does not require a local executable.`)
  }

  const override = (process.env[config.envOverride] || '').trim()
  if (override) {
    try {
      await fs.access(override, fsConstants.X_OK)
      return override
    } catch {
      // fallthrough to PATH scan
    }
  }

  // 获取用户 home 目录
  const homeDir = process.env.HOME || process.env.USERPROFILE || ''

  // 额外的搜索路径（Electron 进程的 PATH 可能不包含这些）
  const extraPaths: string[] = []
  if (homeDir) {
    extraPaths.push(path.join(homeDir, '.local', 'bin'))
  }

  const pathEntries = [
    ...extraPaths,
    ...(process.env.PATH || '').split(path.delimiter).filter(Boolean)
  ]

  for (const bin of config.binaries) {
    for (const entry of pathEntries) {
      const candidate = path.join(entry, bin)
      try {
        await fs.access(candidate, fsConstants.X_OK)
        return candidate
      } catch {
        continue
      }
    }
  }
  throw new Error(
    `${config.displayName} not found on PATH. You can set ${config.envOverride} to its absolute path.`
  )
}

export async function detect(runner: Runner): Promise<DetectResult> {
  // OpenCode runners 使用 SDK 模式，总是可用
  if (runner.startsWith('opencode')) {
    return { name: runner, version: 'sdk' }
  }

  try {
    const bin = await findExecutable(runner)
    const version = await getVersionWithFallback(bin)
    return { name: runner, executablePath: bin, version }
  } catch {
    return { name: runner }
  }
}

export async function detectAll(): Promise<{
  codex: DetectResult
  opencode: DetectResult
  kimiCli: DetectResult
}> {
  const [codex, opencode, kimiCli] = await Promise.all([
    detect('codex'),
    detect('opencode'),
    detect('kimi-cli')
  ])
  return { codex, opencode, kimiCli }
}
