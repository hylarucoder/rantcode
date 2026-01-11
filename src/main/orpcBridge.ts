import { spawn } from 'node:child_process'
import * as fs from 'node:fs/promises'

import { BrowserWindow, ipcMain } from 'electron'
import type { WebContents } from 'electron'
import { os, setHiddenRouterContract, type Context } from '@orpc/server'
import { StandardRPCHandler } from '@orpc/server/standard'
import { createServerPeerHandleRequestFn } from '@orpc/server/standard-peer'
import { ServerPeer } from '@orpc/standard-server-peer'
import type { EncodedMessage } from '@orpc/standard-server-peer'
import { z } from 'zod'

import { PROCESS_KILL_TIMEOUT, SLOW_ORPC_THRESHOLD_MS } from '@shared/config/constants'
import type { VendorKey } from '@shared/config/claudeVendors'
import { IPC_ORPC_CONNECT, IPC_ORPC_ERROR, IPC_ORPC_NOTIFY_CONNECT } from '@shared/constants/ipc'
import { contract as rantnoteContract } from '@shared/orpc/contract'
import {
  appendLogInputSchema,
  appendMessagesInputSchema,
  agentsListSchema,
  catalogSchema,
  claudeTokensSchema,
  claudeVendorRunInputSchema,
  claudeVendorTestResultSchema,
  claudeVendorsCatalogSchema,
  codexRunnerConfigSchema,
  codexRunnerTestResultSchema,
  commandsListSchema,
  createSessionInputSchema,
  createVaultInputSchema,
  deleteSessionInputSchema,
  fsFileSchema,
  fsReadInputSchema,
  fsRemoveInputSchema,
  fsTreeInputSchema,
  fsTreeNodeSchema,
  fsWriteInputSchema,
  generalSettingsSchema,
  getMessageLogsInputSchema,
  getSessionInputSchema,
  gitDiffInputSchema,
  gitDiffSchema,
  gitStatusInputSchema,
  gitStatusSchema,
  healthResponseSchema,
  listSessionsInputSchema,
  logsResultSchema,
  mcpServersListSchema,
  okResponseSchema,
  removeVaultInputSchema,
  runnerRunInputSchema,
  runnersCatalogSchema,
  runnersInfoSchema,
  sessionSchema,
  skillsListSchema,
  updateInfoSchema,
  updateMessageInputSchema,
  updateSessionInputSchema,
  updateStateSchema,
  updateVaultInputSchema,
  vaultInfoSchema,
  youtubeDownloadInputSchema,
  youtubeDownloadResultSchema,
  youtubeFetchInfoInputSchema,
  youtubeFetchInfoResultSchema,
  youtubeValidateUrlInputSchema,
  youtubeValidateUrlResultSchema
} from '@shared/orpc/schemas'
import type { MessagePortMainWithStart } from '@shared/types/electron'
import { getErrorMessage } from '@shared/utils/errorLike'
import type { Runner } from '@shared/runners'

import { dbSessionService } from './db/services/sessionService'
import { registerNotifyPort, unregisterNotifyPort } from './notifyBridge'
import { runClaudeCodeSDKTest } from './runners/claudecode-sdk'
import { cancelCodex, runCodex } from './runners/codex'
import { detectAll } from './runners/detect'
import { agentsService } from './services/agents'
import { commandsService } from './services/commands'
import { addDocsSubscriber, removeDocsSubscriber } from './services/docsWatcher'
import { FsService } from './services/fs'
import { GitService } from './services/git'
import { loggerService } from './services/loggerService'
import { mcpService } from './services/mcp'
import { skillsService } from './services/skills'
import { SystemService } from './services/system'
import { vaultContextManager } from './services/vaultContext'
import { getActiveVault, resolveVaultRoot, setActiveVault, VaultService } from './services/vaults'
import { YouTubeService } from './services/youtube'
import { readGeneralSettings, writeGeneralSettings } from './settings/general'
import { createJsonStore } from './settings/jsonStore'
import { readClaudeTokens, writeClaudeTokens } from './settings/tokens'
import { updateService } from './updater'

/**
 * Tracks which contentsId has already registered a destroyed cleanup listener,
 * to avoid triggering `once('destroyed', ...)` multiple times for the same WebContents.
 */
const notifyDestroyTracked = new Set<number>()

/**
 * Set up oRPC server over Electron MessagePort (renderer <-> main).
 *
 * Renderer should call: ipcRenderer.postMessage('orpc:connect', null, [port])
 * and use @orpc/client RPCLink with that MessagePort.
 */
export function setupOrpcBridge(): void {
  const system = new SystemService()
  const fsSvc = new FsService()
  const vaults = new VaultService()
  const gitSvc = new GitService()
  const ytSvc = new YouTubeService()
  const sessionSvc = dbSessionService

  const orpcLog = loggerService.child('orpc')

  function extractInputContext(input: unknown): Record<string, unknown> | undefined {
    if (!input || typeof input !== 'object') {
      return undefined
    }

    const inputRecord = input as Record<string, unknown>
    const keys = ['vaultId', 'sessionId', 'messageId', 'traceId'] as const
    const ctx: Record<string, unknown> = {}

    for (const key of keys) {
      const value = inputRecord[key]
      if (typeof value === 'string') {
        ctx[key] = value
      }
    }

    return Object.keys(ctx).length > 0 ? ctx : undefined
  }

  /** Broadcast error to all windows and log it */
  function broadcastError(label: string, error: unknown, input?: unknown): void {
    const errorWithStack = error as { stack?: string; message?: string }
    const msg = errorWithStack?.message || String(error)
    const inputCtx = extractInputContext(input)

    orpcLog.error(`call failed: ${label}`, {
      label,
      message: msg,
      stack: errorWithStack?.stack,
      ...inputCtx
    })

    try {
      const windows = BrowserWindow.getAllWindows()
      for (const win of windows) {
        win.webContents.send(IPC_ORPC_ERROR, {
          label,
          stack: errorWithStack?.stack,
          message: errorWithStack?.message
        })
      }
    } catch {
      // Ignored - notification is best-effort
    }
  }

  /** Wrap handler with unified error handling */
  function withErrorHandler<T>(label: string, fn: () => Promise<T>): () => Promise<T> {
    return async function (): Promise<T> {
      try {
        return await fn()
      } catch (err: unknown) {
        broadcastError(label, err)
        throw err
      }
    }
  }

  /** Wrap handler with input and unified error handling */
  function withInputErrorHandler<I, T>(
    label: string,
    fn: (input: I) => Promise<T>
  ): (ctx: { input: I }) => Promise<T> {
    return async function ({ input }): Promise<T> {
      try {
        return await fn(input)
      } catch (err: unknown) {
        broadcastError(label, err, input)
        throw err
      }
    }
  }

  /** Wrap vault-aware handler with automatic active vaultId injection */
  function withVaultContext<I extends { vaultId?: string }, T>(
    label: string,
    fn: (input: I & { vaultId: string }) => Promise<T>
  ): (ctx: { input: I }) => Promise<T> {
    return async function ({ input }): Promise<T> {
      // If vaultId not provided, get from active vault context
      let vaultId = input.vaultId
      if (!vaultId) {
        vaultId = vaultContextManager.getActiveVaultOrThrow()
      }
      const enrichedInput = { ...input, vaultId } as I & { vaultId: string }

      try {
        return await fn(enrichedInput)
      } catch (err: unknown) {
        broadcastError(label, err, enrichedInput)
        throw err
      }
    }
  }

  /**
   * Get the WebContents for the current oRPC call.
   *
   * - Prefers the currently focused window
   * - Falls back to the first available window if no focused window
   * - Returns null if no windows are available
   *
   * This avoids "No active window" errors on certain platforms/focus edge cases,
   * and is safe when the app has only a single window.
   */
  function getActiveWebContents(): WebContents | null {
    const focused = BrowserWindow.getFocusedWindow()
    if (focused && !focused.isDestroyed()) {
      return focused.webContents
    }

    const candidates = BrowserWindow.getAllWindows().filter((w) => !w.isDestroyed())
    if (candidates.length > 0) {
      return candidates[0].webContents
    }

    return null
  }

  // Providers store
  type Catalog = z.infer<typeof catalogSchema>
  const providersStore = createJsonStore<Catalog>('providers.json')

  // Vendors store (Claude Code)
  type ClaudeVendorsCatalog = z.infer<typeof claudeVendorsCatalogSchema>
  const vendorsStore = createJsonStore<ClaudeVendorsCatalog>('vendors.json', {
    schema: claudeVendorsCatalogSchema
  })

  const VENDOR_RUNNER_MAP: Record<VendorKey, Runner> = {
    anthropic: 'claude-code',
    kimi: 'claude-code-kimi',
    glm: 'claude-code-glm',
    minimax: 'claude-code-minimax',
    custom: 'claude-code'
  }

  // Agents (Codex) store
  type RunnersCatalog = z.infer<typeof runnersCatalogSchema>
  const runnersStore = createJsonStore<RunnersCatalog>('runners.json')

  async function testCodexRunner(cfg: {
    binPath?: string
    args?: string[]
  }): Promise<{ ok: boolean; error?: string; output?: string }> {
    // Validate binary path exists and is executable
    try {
      if (!cfg.binPath) {
        return { ok: false, error: 'No binary path' }
      }
      await fs.access(cfg.binPath, fs.constants.X_OK)
    } catch (err: unknown) {
      const msg = getErrorMessage(err)
      return { ok: false, error: msg || 'Binary not accessible' }
    }

    // Build args with --version if not already present
    const args = Array.isArray(cfg.args) ? cfg.args.slice() : []
    const withVersion = args.includes('--version') ? args : [...args, '--version']

    // Spawn the process
    const child = spawn(cfg.binPath!, withVersion, {
      env: { ...process.env, NO_COLOR: '1' },
      stdio: ['ignore', 'pipe', 'pipe']
    })

    let out = ''
    let errOut = ''
    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (d) => {
      out += String(d)
    })
    child.stderr.on('data', (d) => {
      errOut += String(d)
    })

    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        try {
          child.kill()
        } catch {
          // Ignore kill errors
        }
        resolve({ ok: true, output: out || errOut })
      }, PROCESS_KILL_TIMEOUT)

      child.on('close', (code) => {
        clearTimeout(timer)
        const exitCode = code ?? 0
        resolve({
          ok: exitCode === 0,
          output: out || errOut,
          error: exitCode === 0 ? undefined : `exit ${code}`
        })
      })

      child.on('error', (e: unknown) => {
        clearTimeout(timer)
        resolve({
          ok: false,
          error: getErrorMessage(e) || 'spawn error',
          output: out || errOut
        })
      })
    })
  }

  // Define an orpc router mirroring our shared contract
  const router = os.router({
    system: {
      health: os
        .output(healthResponseSchema)
        .handler(withErrorHandler('system.health', () => system.health())),
      version: os
        .output(z.object({ version: z.string() }))
        .handler(withErrorHandler('system.version', () => system.version()))
    },
    fs: {
      tree: os
        .input(fsTreeInputSchema)
        .output(fsTreeNodeSchema)
        .handler(withVaultContext('fs.tree', (input) => fsSvc.tree(input))),
      read: os
        .input(fsReadInputSchema)
        .output(fsFileSchema)
        .handler(withVaultContext('fs.read', (input) => fsSvc.read(input))),
      write: os
        .input(fsWriteInputSchema)
        .output(okResponseSchema)
        .handler(withVaultContext('fs.write', (input) => fsSvc.write(input))),
      remove: os
        .input(fsRemoveInputSchema)
        .output(okResponseSchema)
        .handler(withVaultContext('fs.remove', (input) => fsSvc.remove(input)))
    },
    vaults: {
      list: os
        .output(vaultInfoSchema.array())
        .handler(withErrorHandler('vaults.list', () => vaults.list())),
      add: os
        .input(createVaultInputSchema)
        .output(vaultInfoSchema)
        .handler(withInputErrorHandler('vaults.add', (input) => vaults.add(input))),
      update: os
        .input(updateVaultInputSchema)
        .output(vaultInfoSchema)
        .handler(withInputErrorHandler('vaults.update', (input) => vaults.update(input))),
      remove: os
        .input(removeVaultInputSchema)
        .output(okResponseSchema)
        .handler(withInputErrorHandler('vaults.remove', (input) => vaults.remove(input))),
      setActive: os
        .input(z.object({ vaultId: z.string() }))
        .output(z.object({ ok: z.boolean() }))
        .handler(withInputErrorHandler('vaults.setActive', async (input) => {
          setActiveVault(input.vaultId)
          // Update agents service with project directory
          const vaultList = await vaults.list()
          const vault = vaultList.find((v: { id: string }) => v.id === input.vaultId)
          if (vault) {
            agentsService.setProjectDir(vault.repoPath)
            mcpService.setProjectDir(vault.repoPath)
            commandsService.setProjectDir(vault.repoPath)
          }
          return { ok: true }
        })),
      getActive: os
        .output(z.object({ vaultId: z.string().nullable() }))
        .handler(withErrorHandler('vaults.getActive', async () => {
          return { vaultId: getActiveVault() }
        })),
      pickRepoPath: os
        .output(z.union([z.object({ path: z.string() }), z.null()]))
        .handler(withErrorHandler('vaults.pickRepoPath', () => vaults.pickRepoPath()))
    },
    providers: {
      get: os
        .output(catalogSchema)
        .handler(withErrorHandler('providers.get', () => providersStore.read())),
      set: os
        .input(catalogSchema)
        .output(catalogSchema)
        .handler(
          withInputErrorHandler('providers.set', async (input) => {
            await providersStore.write(input)
            return input
          })
        )
    },
    vendors: {
      getClaudeCode: os
        .output(claudeVendorsCatalogSchema)
        .handler(withErrorHandler('vendors.getClaudeCode', () => vendorsStore.read())),
      setClaudeCode: os
        .input(claudeVendorsCatalogSchema)
        .output(claudeVendorsCatalogSchema)
        .handler(
          withInputErrorHandler('vendors.setClaudeCode', async (input) => {
            await vendorsStore.write(input)
            return input
          })
        ),
      runClaudePrompt: os
        .input(claudeVendorRunInputSchema)
        .output(claudeVendorTestResultSchema)
        .handler(
          withInputErrorHandler('vendors.runClaudePrompt', async (input) => {
            const activeVaultId = getActiveVault()
            if (!activeVaultId) {
              return { ok: false, error: 'No active vault' }
            }

            const repoRoot = await resolveVaultRoot(activeVaultId)
            const runner = VENDOR_RUNNER_MAP[input.config.vendorKey] ?? 'claude-code'

            return runClaudeCodeSDKTest({
              runner,
              repoRoot,
              prompt: input.prompt,
              modelOverride: input.config.modelPrimary,
              tokenOverride: input.token
            })
          })
        )
    },
    // Runner 配置和执行（底层 AI 执行器）
    runners: {
      // 执行 runner
      run: os
        .input(runnerRunInputSchema)
        .output(z.object({ traceId: z.string() }))
        .handler(
          withInputErrorHandler('runners.run', async (input) => {
            const wc = getActiveWebContents()
            if (!wc) {
              throw new Error('No active window')
            }
            return runCodex(wc.id, input)
          })
        ),
      cancel: os
        .input(z.object({ traceId: z.string() }))
        .output(z.object({ ok: z.boolean() }))
        .handler(
          withInputErrorHandler('runners.cancel', async (input) => cancelCodex(input.traceId))
        ),
      // 配置管理
      get: os
        .output(runnersCatalogSchema)
        .handler(withErrorHandler('runners.get', () => runnersStore.read())),
      set: os
        .input(runnersCatalogSchema)
        .output(runnersCatalogSchema)
        .handler(
          withInputErrorHandler('runners.set', async (input) => {
            await runnersStore.write(input)
            return input
          })
        ),
      testCodex: os
        .input(codexRunnerConfigSchema)
        .output(codexRunnerTestResultSchema)
        .handler(
          withInputErrorHandler('runners.testCodex', async (input) =>
            testCodexRunner(input as { binPath?: string; args?: string[] })
          )
        ),
      info: os.output(runnersInfoSchema).handler(
        withErrorHandler('runners.info', async () => {
          const all = await detectAll()
          return {
            codex: { executablePath: all.codex.executablePath, version: all.codex.version },
            claudeCode: {
              executablePath: all.claudeCode.executablePath,
              version: all.claudeCode.version
            },
            kimiCli: { executablePath: all.kimiCli.executablePath, version: all.kimiCli.version }
          }
        })
      ),
      getClaudeTokens: os.output(claudeTokensSchema).handler(
        withErrorHandler('runners.getClaudeTokens', () => readClaudeTokens())
      ),
      setClaudeTokens: os
        .input(claudeTokensSchema)
        .output(claudeTokensSchema)
        .handler(
          withInputErrorHandler('runners.setClaudeTokens', async (input) => {
            await writeClaudeTokens(input)
            return input
          })
        )
    },
    app: {
      getGeneral: os.output(generalSettingsSchema).handler(
        withErrorHandler('app.getGeneral', async () => readGeneralSettings())
      ),
      setGeneral: os
        .input(generalSettingsSchema)
        .output(generalSettingsSchema)
        .handler(
          withInputErrorHandler('app.setGeneral', async (input) => {
            await writeGeneralSettings(input)
            return input
          })
        ),
      toggleMaximize: os.output(z.void()).handler(
        withErrorHandler('app.toggleMaximize', async () => {
          const win = BrowserWindow.getFocusedWindow()
          if (!win) return
          if (win.isMaximized()) win.unmaximize()
          else win.maximize()
        })
      )
    },
    docs: {
      subscribe: os
        .input(z.object({ vaultId: z.string().optional() }))
        .output(z.object({ ok: z.boolean(), error: z.string().optional() }))
        .handler(withVaultContext('docs.subscribe', async (input) => {
          try {
            // Attach to the renderer that owns the MessagePort connection (focused window)
            const wc = getActiveWebContents()
            if (!wc) return { ok: false, error: 'No active window' }
            await addDocsSubscriber(input.vaultId!, wc)
            return { ok: true }
          } catch (err: unknown) {
            const msg = getErrorMessage(err) || 'subscribe failed'
            return { ok: false, error: msg }
          }
        })),
      unsubscribe: os
        .input(z.object({ vaultId: z.string().optional() }))
        .output(z.void())
        .handler(withVaultContext('docs.unsubscribe', async (input) => {
          try {
            const wc = getActiveWebContents()
            if (wc) removeDocsSubscriber(input.vaultId!, wc.id)
          } catch {
            // ignore
          }
        }))
    },
    git: {
      status: os
        .input(gitStatusInputSchema)
        .output(gitStatusSchema)
        .handler(withVaultContext('git.status', (input) => gitSvc.status(input))),
      diff: os
        .input(gitDiffInputSchema)
        .output(gitDiffSchema)
        .handler(withVaultContext('git.diff', (input) => gitSvc.diff(input)))
    },
    sessions: {
      list: os
        .input(listSessionsInputSchema)
        .output(sessionSchema.array())
        .handler(withVaultContext('sessions.list', (input) => sessionSvc.list(input))),
      get: os
        .input(getSessionInputSchema)
        .output(sessionSchema.nullable())
        .handler(withVaultContext('sessions.get', (input) => sessionSvc.get(input))),
      create: os
        .input(createSessionInputSchema)
        .output(sessionSchema)
        .handler(withVaultContext('sessions.create', (input) => sessionSvc.create(input))),
      update: os
        .input(updateSessionInputSchema)
        .output(sessionSchema)
        .handler(withVaultContext('sessions.update', (input) => sessionSvc.update(input))),
      delete: os
        .input(deleteSessionInputSchema)
        .output(okResponseSchema)
        .handler(withVaultContext('sessions.delete', (input) => sessionSvc.delete(input))),
      appendMessages: os
        .input(appendMessagesInputSchema)
        .output(sessionSchema)
        .handler(
          withVaultContext('sessions.appendMessages', (input) =>
            sessionSvc.appendMessages(input)
          )
        ),
      updateMessage: os
        .input(updateMessageInputSchema)
        .output(sessionSchema)
        .handler(
          withVaultContext('sessions.updateMessage', (input) =>
            sessionSvc.updateMessage(input)
          )
        ),
      getMessageLogs: os
        .input(getMessageLogsInputSchema)
        .output(logsResultSchema)
        .handler(
          withVaultContext('sessions.getMessageLogs', (input) =>
            sessionSvc.getMessageLogs(input)
          )
        ),
      appendLog: os
        .input(appendLogInputSchema)
        .output(okResponseSchema)
        .handler(
          withVaultContext('sessions.appendLog', (input) => sessionSvc.appendLog(input))
        )
    },
    // SessionTask Architecture (new)
    sessionTasks: {
      list: os
        .input(z.object({
          vaultId: z.string().optional(),
          includeArchived: z.boolean().optional(),
          status: z.string().optional()
        }))
        .output(z.array(z.any()))
        .handler(withVaultContext('sessionTasks.list', async (input) => {
          const { listSessionTasks } = await import('./services/sessionTask')
          return listSessionTasks(input.vaultId, {
            includeArchived: input.includeArchived,
            status: input.status as any
          })
        })),
      get: os
        .input(z.object({
          sessionTaskId: z.string(),
          includeRuns: z.boolean().optional(),
          includeTurns: z.boolean().optional()
        }))
        .output(z.any().nullable())
        .handler(withInputErrorHandler('sessionTasks.get', async (input) => {
          const { getSessionTask } = await import('./services/sessionTask')
          return getSessionTask(input.sessionTaskId, {
            includeRuns: input.includeRuns,
            includeTurns: input.includeTurns
          })
        })),
      create: os
        .input(z.object({
          title: z.string(),
          source: z.enum(['manual', 'playbook', 'skill', 'command', 'automation']),
          sourceRef: z.string().optional(),
          vaultId: z.string().optional(),
          workingDir: z.string().optional(),
          defaultAgentId: z.string().optional(),
          defaultRunnerId: z.string().optional(),
          queuePolicy: z.enum(['queue', 'direct']).optional()
        }))
        .output(z.any())
        .handler(withVaultContext('sessionTasks.create', async (input) => {
          const { createTask } = await import('./services/sessionTask')
          return createTask({
            title: input.title,
            source: input.source,
            sourceRef: input.sourceRef,
            vaultId: input.vaultId,
            workingDir: input.workingDir,
            defaultAgentId: input.defaultAgentId,
            defaultRunnerId: input.defaultRunnerId,
            queuePolicy: input.queuePolicy
          })
        })),
      submit: os
        .input(z.object({
          sessionTaskId: z.string(),
          input: z.object({
            content: z.string(),
            mentions: z.array(z.any()).optional(),
            attachments: z.array(z.any()).optional()
          }),
          runnerSnapshot: z.object({
            runnerId: z.string(),
            provider: z.string(),
            model: z.string(),
            version: z.string().optional(),
            params: z.record(z.string(), z.unknown()).optional()
          })
        }))
        .output(z.any())
        .handler(withInputErrorHandler('sessionTasks.submit', async (input) => {
          const { submitTask } = await import('./services/sessionTask')
          return submitTask({
            sessionTaskId: input.sessionTaskId,
            input: input.input,
            runnerSnapshot: input.runnerSnapshot
          })
        })),
      cancel: os
        .input(z.object({ sessionTaskId: z.string() }))
        .output(okResponseSchema)
        .handler(withInputErrorHandler('sessionTasks.cancel', async (input) => {
          const { cancelTask } = await import('./services/sessionTask')
          await cancelTask(input.sessionTaskId)
          return { ok: true }
        })),
      archive: os
        .input(z.object({ sessionTaskId: z.string() }))
        .output(okResponseSchema)
        .handler(withInputErrorHandler('sessionTasks.archive', async (input) => {
          const { archiveTask } = await import('./services/sessionTask')
          await archiveTask(input.sessionTaskId)
          return { ok: true }
        })),
      delete: os
        .input(z.object({ sessionTaskId: z.string() }))
        .output(okResponseSchema)
        .handler(withInputErrorHandler('sessionTasks.delete', async (input) => {
          const { deleteSessionTask } = await import('./services/sessionTask')
          await deleteSessionTask(input.sessionTaskId)
          return { ok: true }
        }))
    },
    updater: {
      getInfo: os.output(updateInfoSchema).handler(async () => {
        return {
          channel: updateService.getChannel(),
          currentVersion: updateService.getVersion(),
          state: updateService.getState()
        }
      }),
      checkForUpdates: os.output(updateStateSchema).handler(async () => {
        return updateService.checkForUpdates()
      }),
      downloadUpdate: os.output(okResponseSchema).handler(async () => {
        await updateService.downloadUpdate()
        return { ok: true }
      }),
      quitAndInstall: os.output(okResponseSchema).handler(async () => {
        updateService.quitAndInstall()
        return { ok: true }
      })
    },
    youtube: {
      download: os
        .input(youtubeDownloadInputSchema)
        .output(youtubeDownloadResultSchema)
        .handler(withInputErrorHandler('youtube.download', (input) => ytSvc.download(input))),
      validateUrl: os
        .input(youtubeValidateUrlInputSchema)
        .output(youtubeValidateUrlResultSchema)
        .handler(
          withInputErrorHandler('youtube.validateUrl', async (input) => {
            const videoId = ytSvc.extractVideoId(input.url)
            return {
              valid: !!videoId,
              videoId: videoId || undefined,
              error: videoId ? undefined : 'Invalid YouTube URL'
            }
          })
        ),
      fetchInfo: os
        .input(youtubeFetchInfoInputSchema)
        .output(youtubeFetchInfoResultSchema)
        .handler(withInputErrorHandler('youtube.fetchInfo', (input) => ytSvc.fetchInfo(input)))
    },
    skills: {
      list: os
        .output(skillsListSchema)
        .handler(async () => skillsService.list())
    },
    agents: {
      list: os
        .output(agentsListSchema)
        .handler(async () => agentsService.list())
    },
    mcp: {
      list: os
        .output(mcpServersListSchema)
        .handler(async () => mcpService.list())
    },
    commands: {
      list: os
        .output(commandsListSchema)
        .handler(async () => commandsService.list())
    },
    trace: {
      readParsed: os
        .input(z.object({ path: z.string(), base: z.string().optional(), vaultId: z.string().optional() }))
        .output(z.array(z.any()))
        .handler(withVaultContext('trace.readParsed', async (input) => {
          const { parseAgentTrace } = await import('./lib/logParsers')
          const file = await fsSvc.read({ path: input.path, base: input.base as 'vaultRoot' | '.rantnote' | '' | undefined, vaultId: input.vaultId })
          return parseAgentTrace(file.content || '')
        }))
    }
  })

  // Attach shared contract to the router for introspection/tools
  try {
    setHiddenRouterContract(router, rantnoteContract)
  } catch {
    // ignored - tooling contract linking may be unavailable in prod
  }

  const handler = new StandardRPCHandler<Context>(router, {
    // Prefix is optional; keep default so procedures map to /system/health etc internally.
  })

  ipcMain.on(IPC_ORPC_CONNECT, (event) => {
    const [port] = event.ports
    if (!port) return
    orpcLog.info('renderer connected')

    // Wire ServerPeer to the MessagePort
    const peer = new ServerPeer(async (encoded) => {
      // Forward encoded messages back to renderer
      port.postMessage(encoded)
    })

    const handleRequest = createServerPeerHandleRequestFn(handler, {
      context: {} as Context
    })

    // Handle incoming messages
    port.on('message', (event) => {
      const t0 = Date.now()
      // Let ServerPeer decode and route
      const data = (event as unknown as { data: EncodedMessage }).data
      void peer
        .message(data, handleRequest)
        .then(() => {
          const dt = Date.now() - t0
          // 只在请求耗时超过阈值时打印警告，正常情况不打印日志
          if (dt > SLOW_ORPC_THRESHOLD_MS) {
            orpcLog.warn('orpc-message-slow', { durationMs: dt })
          }
        })
        .catch((err) => {
          const asErr = err as { stack?: string; message?: string }
          orpcLog.error('failed to handle message', {
            message: asErr?.message,
            stack: asErr?.stack
          })
        })
    })

    // Start the port; renderer owns the other end
    ;(port as MessagePortMainWithStart).start?.()
  })

  // Secondary notify channel (server -> renderer) for out-of-band events
  ipcMain.on(IPC_ORPC_NOTIFY_CONNECT, (event) => {
    const [port] = event.ports
    if (!port) return
    const wc = event.sender
    registerNotifyPort(wc.id, port)
    if (!notifyDestroyTracked.has(wc.id)) {
      notifyDestroyTracked.add(wc.id)
      wc.once('destroyed', () => {
        unregisterNotifyPort(wc.id)
        notifyDestroyTracked.delete(wc.id)
      })
    }
  })
}
