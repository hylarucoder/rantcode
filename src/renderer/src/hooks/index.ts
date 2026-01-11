// Vault-related hooks
export { useActiveVault, useActiveVaultId, useActiveVaultIdOptional, useActiveVaultOptional } from './useActiveVault'

// Thumbnails
export {
  useThumbnailsQuery,
  useUploadThumbnailMutation,
  useUpdateThumbnailMutation,
  useDeleteThumbnailMutation,
  thumbnailKeys
} from './useThumbnailsQuery'

// Chat/Session hooks
export { useVaultChat, EMPTY_SESSIONS } from './useVaultChat'
export { useSessionEventStream, appendDeltaToMessage, applyEventToMessage } from './useSessionEventStream'
export { useAgentRunner } from './useAgentRunner'
export { useMessageLogs } from './useMessageLogs'

// SessionTask architecture hooks
export { useSessionTaskRunner, type SessionTaskRunOptions, type SessionTaskRunResult } from './useSessionTaskRunner'
export { useSessionTaskChat, EMPTY_SESSION_TASKS } from './useSessionTaskChat'

// UI hooks
export { useVaultUI, useTimeDisplayMode } from './useVaultUI'
export { usePromptsStore } from '@renderer/store'
export { useIsMobile } from './useMobile'
export { useThemeMode } from './useThemeMode'
export { useAutoScrollBottom } from './useAutoScroll'
export { useRunningTasks, type RunningTask } from './useRunningTasks'
export { useLanguageSync } from './useLanguageSync'
export { useSfx } from './useSfx'
export { useSharedNow } from './useSharedNow'
export { useCopyToClipboard } from './useCopyToClipboard'
export { useMarkdownRenderer } from './useMarkdownRenderer'
export { usePreviewDocument } from './usePreviewDocument'
export { usePreviewRefManager } from './usePreviewRefManager'

// Composer hooks
export { useSlashCommands, type SlashCommand } from './useSlashCommands'
export { useMenuState, type MenuState } from './useMenuState'
export { useFilePaths } from './useFilePaths'

// Kanban hooks
export { useKanbanTasks, type UseKanbanTasksOptions, type UseKanbanTasksReturn } from './useKanbanTasks'
export { useKanbanDnd, type UseKanbanDndOptions, type UseKanbanDndReturn } from './useKanbanDnd'
export { useKanbanFilters, type KanbanFiltersState, type UseKanbanFiltersReturn } from './useKanbanFilters'

// Dashboard hooks
export { useCreatorStats } from './useCreatorStats'
export { useActiveProjects } from './useActiveProjects'
export { useRecentCollections } from './useRecentCollections'
export { useTopicSuggestions } from './useTopicSuggestions'
export { useProjects } from './useProjects'
export { useParaTreeQuery } from './useParaTreeQuery'

// Entity file loader hooks  
export { useEntityFileLoader, useEntityAutoLoad } from './useEntityFileLoader'
export { useMdxFiles } from './useMdxFiles'

// Git hooks
export { useGitAutoRefresh } from './useGitAutoRefresh'

// Settings hooks
export { useVendorConfig } from './useVendorConfig'
export { useVendorTest, type TestResult } from './useVendorTest'

// Docs hooks
export { useDocsWatcher, useDocContent, useDocsTreeAutoRefetch } from './useDocs'

