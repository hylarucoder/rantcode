/**
 * oRPC Schema 模块索引
 *
 * 将所有 schema 按领域拆分后统一导出，保持向后兼容。
 */

// Common
export {
  baseKeySchema,
  healthResponseSchema,
  okResponseSchema,
  type HealthResponse
} from './common'

// Constants
export { FS_BASE_KEYS, DEFAULT_FS_BASE, type FsBase } from '../../constants'

// File System
export {
  fsTreeNodeSchema,
  fsFileSchema,
  fsTreeInputSchema,
  fsReadInputSchema,
  fsWriteInputSchema,
  fsRemoveInputSchema,
  isFsTreeNode,
  type FsTreeNode,
  type FsFile
} from './fs'

// Vault
export {
  vaultInfoSchema,
  createVaultInputSchema,
  updateVaultInputSchema,
  removeVaultInputSchema,
  type VaultInfo,
  type CreateVaultInput,
  type UpdateVaultInput
} from './vault'

// Git
export {
  gitFileStatusSchema,
  gitStatusSchema,
  gitStatusInputSchema,
  gitDiffInputSchema,
  gitDiffHunkSchema,
  gitDiffFileSchema,
  gitDiffSchema,
  type GitFileStatus,
  type GitStatus,
  type GitDiffHunk,
  type GitDiffFile,
  type GitDiff
} from './git'

// Session
export {
  logEntrySchema,
  logMetaSchema,
  messageSchema,
  runnerContextMapSchema,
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
  type Session,
  type Message,
  type LogEntry,
  type LogMeta,
  type LogsResult
} from './session'

// Settings
export { generalSettingsSchema, type GeneralSettings } from './settings'

// Provider
export {
  modelSchema,
  providerSchema,
  catalogSchema,
  claudeVendorKeySchema,
  claudeVendorConfigSchema,
  claudeVendorsCatalogSchema,
  claudeVendorTestResultSchema,
  claudeVendorRunInputSchema,
  type Catalog,
  type ClaudeVendorConfig,
  type ClaudeVendorsCatalog,
  type ClaudeVendorTestResult,
  type ClaudeVendorRunInput
} from './provider'

// Runner
export {
  codexRunnerConfigSchema,
  runnersCatalogSchema,
  codexRunnerTestResultSchema,
  runnerRunInputSchema,
  runnerInfoSchema,
  runnersInfoSchema,
  claudeTokensSchema,
  type RunnersCatalog,
  type RunnerRunInput
} from './runner'

// Updater
export { updateStateSchema, updateInfoSchema, type UpdateState, type UpdateInfo } from './updater'

// YouTube
export {
  youtubeDownloadInputSchema,
  youtubeDownloadResultSchema,
  youtubeValidateUrlInputSchema,
  youtubeValidateUrlResultSchema,
  youtubeFetchInfoInputSchema,
  youtubeFetchInfoResultSchema,
  type YouTubeDownloadInput,
  type YouTubeDownloadResult,
  type YouTubeValidateUrlInput,
  type YouTubeValidateUrlResult,
  type YouTubeFetchInfoInput,
  type YouTubeFetchInfoResult
} from './youtube'

// Skills
export { skillInfoSchema, skillsListSchema, type SkillInfo, type SkillsList } from './skills'

// Agents
export {
  agentInfoSchema,
  agentsListSchema,
  type AgentInfo,
  type AgentsList
} from './agents'

// MCP
export {
  mcpServerConfigSchema,
  mcpServerInfoSchema,
  mcpConfigSchema,
  mcpServersListSchema,
  type McpServerConfig,
  type McpServerInfo,
  type McpConfig,
  type McpServersList
} from './mcp'

// Commands
export {
  commandInfoSchema,
  commandsListSchema,
  type CommandInfo,
  type CommandsList
} from './commands'

// Trace
export { traceReadInputSchema, type TraceReadInput } from './trace'
