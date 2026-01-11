import { oc, type AnyContractRouter } from '@orpc/contract'
import { z } from 'zod'
import {
  healthResponseSchema,
  fsTreeInputSchema,
  fsTreeNodeSchema,
  fsReadInputSchema,
  fsWriteInputSchema,
  fsRemoveInputSchema,
  fsFileSchema,
  vaultInfoSchema,
  createVaultInputSchema,
  updateVaultInputSchema,
  removeVaultInputSchema,
  okResponseSchema,
  catalogSchema,
  claudeVendorsCatalogSchema,
  claudeVendorTestResultSchema,
  claudeVendorRunInputSchema,
  generalSettingsSchema,
  runnerRunInputSchema,
  runnersCatalogSchema,
  codexRunnerConfigSchema,
  codexRunnerTestResultSchema,
  gitStatusInputSchema,
  gitStatusSchema,
  gitDiffInputSchema,
  gitDiffSchema,
  sessionSchema,
  createSessionInputSchema,
  updateSessionInputSchema,
  deleteSessionInputSchema,
  appendMessagesInputSchema,
  updateMessageInputSchema,
  listSessionsInputSchema,
  getSessionInputSchema,
  getMessageLogsInputSchema,
  logsResultSchema,
  appendLogInputSchema,
  updateStateSchema,
  updateInfoSchema,
  youtubeDownloadInputSchema,
  youtubeDownloadResultSchema,
  youtubeValidateUrlInputSchema,
  youtubeValidateUrlResultSchema,
  youtubeFetchInfoInputSchema,
  youtubeFetchInfoResultSchema,
  skillsListSchema,
  agentsListSchema,
  mcpServersListSchema,
  commandsListSchema,
  traceReadInputSchema
} from './schemas'

// Shared type-only oRPC contract for full inference on client and server.
// This defines the procedures, input/output schemas, and serves as a single source of truth.
export const contract = oc.router({
  system: {
    health: oc.output(healthResponseSchema),
    version: oc.output(z.object({ version: z.string() }))
  },
  fs: {
    tree: oc.input(fsTreeInputSchema).output(fsTreeNodeSchema),
    read: oc.input(fsReadInputSchema).output(fsFileSchema),
    write: oc.input(fsWriteInputSchema).output(okResponseSchema),
    remove: oc.input(fsRemoveInputSchema).output(okResponseSchema)
  },
  vaults: {
    list: oc.output(vaultInfoSchema.array()),
    add: oc.input(createVaultInputSchema).output(vaultInfoSchema),
    update: oc.input(updateVaultInputSchema).output(vaultInfoSchema),
    remove: oc.input(removeVaultInputSchema).output(okResponseSchema),
    setActive: oc.input(z.object({ vaultId: z.string() })).output(z.object({ ok: z.boolean() })),
    getActive: oc.output(z.object({ vaultId: z.string().nullable() })),
    pickRepoPath: oc.output(z.union([z.object({ path: z.string() }), z.null()]))
  },
  providers: {
    get: oc.output(catalogSchema),
    set: oc.input(catalogSchema).output(catalogSchema)
  },
  vendors: {
    getClaudeCode: oc.output(claudeVendorsCatalogSchema),
    setClaudeCode: oc.input(claudeVendorsCatalogSchema).output(claudeVendorsCatalogSchema),
    runClaudePrompt: oc.input(claudeVendorRunInputSchema).output(claudeVendorTestResultSchema)
  },
  // Runner 配置和执行（底层 AI 执行器）
  runners: {
    // 执行 runner
    run: oc.input(runnerRunInputSchema).output(z.object({ traceId: z.string() })),
    cancel: oc.input(z.object({ traceId: z.string() })).output(z.object({ ok: z.boolean() })),
    // 配置管理
    get: oc.output(runnersCatalogSchema),
    set: oc.input(runnersCatalogSchema).output(runnersCatalogSchema),
    testCodex: oc.input(codexRunnerConfigSchema).output(codexRunnerTestResultSchema),
    info: oc.output(
      z.object({
        codex: z.object({ executablePath: z.string().optional(), version: z.string().optional() }),
        claudeCode: z.object({
          executablePath: z.string().optional(),
          version: z.string().optional()
        }),
        kimiCli: z
          .object({ executablePath: z.string().optional(), version: z.string().optional() })
          .optional()
      })
    ),
    getClaudeTokens: oc.output(
      z.object({
        official: z.string().optional(),
        kimi: z.string().optional(),
        glm: z.string().optional(),
        minimax: z.string().optional()
      })
    ),
    setClaudeTokens: oc
      .input(
        z.object({
          official: z.string().optional(),
          kimi: z.string().optional(),
          glm: z.string().optional(),
          minimax: z.string().optional()
        })
      )
      .output(
        z.object({
          official: z.string().optional(),
          kimi: z.string().optional(),
          glm: z.string().optional(),
          minimax: z.string().optional()
        })
      )
  },
  app: {
    getGeneral: oc.output(generalSettingsSchema),
    setGeneral: oc.input(generalSettingsSchema).output(generalSettingsSchema),
    toggleMaximize: oc.output(z.void())
  },
  docs: {
    subscribe: oc
      .input(z.object({ vaultId: z.string().optional() }))
      .output(z.object({ ok: z.boolean(), error: z.string().optional() })),
    unsubscribe: oc.input(z.object({ vaultId: z.string().optional() })).output(z.void())
  },
  git: {
    status: oc.input(gitStatusInputSchema).output(gitStatusSchema),
    diff: oc.input(gitDiffInputSchema).output(gitDiffSchema)
  },
  sessions: {
    list: oc.input(listSessionsInputSchema).output(sessionSchema.array()),
    get: oc.input(getSessionInputSchema).output(sessionSchema.nullable()),
    create: oc.input(createSessionInputSchema).output(sessionSchema),
    update: oc.input(updateSessionInputSchema).output(sessionSchema),
    delete: oc.input(deleteSessionInputSchema).output(okResponseSchema),
    appendMessages: oc.input(appendMessagesInputSchema).output(sessionSchema),
    updateMessage: oc.input(updateMessageInputSchema).output(sessionSchema),
    /** 按需加载消息日志 */
    getMessageLogs: oc.input(getMessageLogsInputSchema).output(logsResultSchema),
    /** 追加单条日志（Runner 执行时调用） */
    appendLog: oc.input(appendLogInputSchema).output(okResponseSchema)
  },
  updater: {
    /** 获取更新信息（渠道、版本、状态） */
    getInfo: oc.output(updateInfoSchema),
    /** 检查更新 */
    checkForUpdates: oc.output(updateStateSchema),
    /** 下载更新 */
    downloadUpdate: oc.output(okResponseSchema),
    /** 退出并安装 */
    quitAndInstall: oc.output(okResponseSchema)
  },
  youtube: {
    /** 下载 YouTube 视频内容（字幕、封面、元数据） */
    download: oc.input(youtubeDownloadInputSchema).output(youtubeDownloadResultSchema),
    /** 验证 YouTube URL */
    validateUrl: oc.input(youtubeValidateUrlInputSchema).output(youtubeValidateUrlResultSchema),
    /** 获取 YouTube 视频信息（标题、封面等） */
    fetchInfo: oc.input(youtubeFetchInfoInputSchema).output(youtubeFetchInfoResultSchema)
  },
  skills: {
    /** 获取所有 Claude Code skills */
    list: oc.output(skillsListSchema)
  },
  agents: {
    /** 获取所有自定义 agents */
    list: oc.output(agentsListSchema)
  },
  mcp: {
    /** 获取所有 MCP 服务器 */
    list: oc.output(mcpServersListSchema)
  },
  commands: {
    /** 获取所有自定义 commands */
    list: oc.output(commandsListSchema)
  },
  trace: {
    /** 读取并解析 trace 文件，返回结构化的 TraceSession[] */
    readParsed: oc.input(traceReadInputSchema).output(z.array(z.any()))
  }
}) satisfies AnyContractRouter

export type RantnoteContract = typeof contract
