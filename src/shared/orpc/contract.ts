import { oc, type AnyContractRouter } from '@orpc/contract'
import { z } from 'zod'
import {
  healthResponseSchema,
  fsTreeInputSchema,
  fsTreeNodeSchema,
  fsReadInputSchema,
  fsWriteInputSchema,
  fsRemoveInputSchema,
  fsCreateInputSchema,
  fsRenameInputSchema,
  fsRemoveDirInputSchema,
  fsMoveInputSchema,
  fsMoveOutputSchema,
  fsFileSchema,
  vaultInfoSchema,
  createVaultInputSchema,
  updateVaultInputSchema,
  removeVaultInputSchema,
  okResponseSchema,
  catalogSchema,
  vendorsCatalogSchema,
  vendorTestResultSchema,
  vendorRunInputSchema,
  generalSettingsSchema,
  runnerRunInputSchema,
  runnersCatalogSchema,
  gitStatusInputSchema,
  gitStatusSchema,
  gitDiffInputSchema,
  gitDiffSchema,
  updateStateSchema,
  updateInfoSchema,
  youtubeDownloadInputSchema,
  youtubeDownloadResultSchema,
  youtubeValidateUrlInputSchema,
  youtubeValidateUrlResultSchema,
  youtubeFetchInfoInputSchema,
  youtubeFetchInfoResultSchema,
  skillsListSchema,
  skillReadFileInputSchema,
  skillReadFileOutputSchema,
  agentsListSchema,
  mcpServersListSchema,
  commandsListSchema,
  traceReadInputSchema,
  paraGetConfigInputSchema,
  paraGetConfigResultSchema,
  paraUpdateConfigInputSchema,
  paraUpdateConfigResultSchema,
  paraDetectInputSchema,
  paraDetectResultSchema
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
    remove: oc.input(fsRemoveInputSchema).output(okResponseSchema),
    create: oc.input(fsCreateInputSchema).output(okResponseSchema),
    rename: oc.input(fsRenameInputSchema).output(okResponseSchema),
    removeDir: oc.input(fsRemoveDirInputSchema).output(okResponseSchema),
    move: oc.input(fsMoveInputSchema).output(fsMoveOutputSchema)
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
    get: oc.output(vendorsCatalogSchema),
    set: oc.input(vendorsCatalogSchema).output(vendorsCatalogSchema),
    runPrompt: oc.input(vendorRunInputSchema).output(vendorTestResultSchema)
  },
  // Runner 配置和执行（底层 AI 执行器）- All-in OpenCode
  runners: {
    // 执行 runner
    run: oc.input(runnerRunInputSchema).output(z.object({ traceId: z.string() })),
    cancel: oc.input(z.object({ traceId: z.string() })).output(z.object({ ok: z.boolean() })),
    // 配置管理
    get: oc.output(runnersCatalogSchema),
    set: oc.input(runnersCatalogSchema).output(runnersCatalogSchema),
    info: oc.output(
      z.object({
        opencode: z.object({
          version: z.string().optional()
        })
      })
    ),
    getVendorTokens: oc.output(
      z.object({
        official: z.string().optional(),
        kimi: z.string().optional(),
        glm: z.string().optional(),
        minimax: z.string().optional()
      })
    ),
    setVendorTokens: oc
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
      .input(z.object({}))
      .output(z.object({ ok: z.boolean(), error: z.string().optional() })),
    unsubscribe: oc.input(z.object({})).output(z.void())
  },
  git: {
    status: oc.input(gitStatusInputSchema).output(gitStatusSchema),
    diff: oc.input(gitDiffInputSchema).output(gitDiffSchema)
  },
  // SessionTask architecture - replaces legacy sessions
  sessionTasks: {
    list: oc
      .input(
        z.object({
          includeArchived: z.boolean().optional(),
          status: z.string().optional()
        })
      )
      .output(z.array(z.any())),
    get: oc
      .input(
        z.object({
          sessionTaskId: z.string(),
          includeRuns: z.boolean().optional(),
          includeTurns: z.boolean().optional()
        })
      )
      .output(z.any().nullable()),
    create: oc
      .input(
        z.object({
          title: z.string(),
          source: z.enum(['manual', 'playbook', 'skill', 'command', 'automation']),
          sourceRef: z.string().optional(),
          workingDir: z.string().optional(),
          defaultAgentId: z.string().optional(),
          defaultRunnerId: z.string().optional(),
          queuePolicy: z.enum(['queue', 'direct']).optional()
        })
      )
      .output(z.any()),
    submit: oc
      .input(
        z.object({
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
        })
      )
      .output(z.any()),
    cancel: oc.input(z.object({ sessionTaskId: z.string() })).output(okResponseSchema),
    archive: oc.input(z.object({ sessionTaskId: z.string() })).output(okResponseSchema),
    delete: oc.input(z.object({ sessionTaskId: z.string() })).output(okResponseSchema),
    updateTurnOutput: oc
      .input(
        z.object({
          sessionTurnId: z.string(),
          output: z.object({
            content: z.string(),
            toolCalls: z.array(z.any()).optional(),
            artifacts: z.array(z.any()).optional()
          })
        })
      )
      .output(okResponseSchema)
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
    /** 获取所有 OpenCode skills */
    list: oc.output(skillsListSchema),
    /** 读取 skill 目录下的文件内容 */
    readFile: oc.input(skillReadFileInputSchema).output(skillReadFileOutputSchema)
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
  },
  para: {
    /** 获取 PARA 目录配置 */
    getConfig: oc.input(paraGetConfigInputSchema).output(paraGetConfigResultSchema),
    /** 更新 PARA 目录配置 */
    updateConfig: oc.input(paraUpdateConfigInputSchema).output(paraUpdateConfigResultSchema),
    /** 检测 vault 中的 PARA 目录 */
    detect: oc.input(paraDetectInputSchema).output(paraDetectResultSchema)
  }
}) satisfies AnyContractRouter

export type RantnoteContract = typeof contract
