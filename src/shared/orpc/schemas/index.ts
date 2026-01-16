/**
 * oRPC Schema 模块索引
 *
 * 将所有 schema 按领域拆分后统一导出。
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
  fsCreateInputSchema,
  fsRenameInputSchema,
  fsRemoveDirInputSchema,
  fsMoveInputSchema,
  fsMoveOutputSchema,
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

// Settings
export { generalSettingsSchema, type GeneralSettings } from './settings'

// Provider & Vendor
export {
  modelSchema,
  providerSchema,
  catalogSchema,
  vendorKeySchema,
  vendorConfigSchema,
  vendorsCatalogSchema,
  vendorTestResultSchema,
  vendorRunInputSchema,
  type Catalog,
  type VendorConfig,
  type VendorsCatalog,
  type VendorTestResult,
  type VendorRunInput
} from './provider'

// Runner
export {
  runnersCatalogSchema,
  runnerRunInputSchema,
  runnerInfoSchema,
  runnersInfoSchema,
  vendorTokensSchema,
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
export {
  skillInfoSchema,
  skillsListSchema,
  skillFileSchema,
  skillReadFileInputSchema,
  skillReadFileOutputSchema,
  type SkillInfo,
  type SkillsList,
  type SkillFile,
  type SkillReadFileInput,
  type SkillReadFileOutput
} from './skills'

// Agents
export { agentInfoSchema, agentsListSchema, type AgentInfo, type AgentsList } from './agents'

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

// PARA Configuration
export {
  paraTypeSchema,
  paraConfigSchema,
  paraGetConfigInputSchema,
  paraGetConfigResultSchema,
  paraUpdateConfigInputSchema,
  paraUpdateConfigResultSchema,
  paraDetectInputSchema,
  paraDetectResultSchema,
  DEFAULT_PARA_DIRS,
  type ParaType,
  type ParaConfig,
  type ParaGetConfigInput,
  type ParaGetConfigResult,
  type ParaUpdateConfigInput,
  type ParaUpdateConfigResult,
  type ParaDetectInput,
  type ParaDetectResult
} from './para'
