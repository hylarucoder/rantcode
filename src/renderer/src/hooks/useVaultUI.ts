import { useEffect, useMemo } from 'react'

import { useShallow } from 'zustand/shallow'

import { useActiveVaultIdOptional } from '@/hooks/useActiveVault'
import type { PreviewTocItem } from '@/features/preview/types'
import type { ActivityView, RightPanelTab } from '@/features/workspace/types'
import type { DocMeta } from '@/types'

import { useUIStore } from '@renderer/store'

// Stable empty array reference to avoid infinite loops in selectors
const EMPTY_TOC: PreviewTocItem[] = []

// Type definitions for default project state
type TimeDisplayMode = 'relative' | 'absolute'
type ChatPanelTab = 'sessions' | 'assistants'
type GitViewMode = 'unified' | 'split'

interface DefaultProjectState {
  selectedDocPath: string | null
  rightTab: RightPanelTab
  previewTocOpen: boolean
  activeView: ActivityView
  previewContent: string | null
  previewToc: PreviewTocItem[]
  activeDoc: DocMeta | null
  timeDisplayMode: TimeDisplayMode
  chatPanelTab: ChatPanelTab
  showArchivedSessions: boolean
  gitSelectedFile: string | null
  gitViewMode: GitViewMode
  gitStagedExpanded: boolean
  gitUnstagedExpanded: boolean
}

// Default project state values
const DEFAULT_PROJECT_STATE: DefaultProjectState = {
  selectedDocPath: null,
  rightTab: 'preview',
  previewTocOpen: false,
  activeView: 'docs',
  previewContent: null,
  previewToc: EMPTY_TOC,
  activeDoc: null,
  timeDisplayMode: 'relative',
  chatPanelTab: 'sessions',
  showArchivedSessions: false,
  gitSelectedFile: null,
  gitViewMode: 'unified',
  gitStagedExpanded: true,
  gitUnstagedExpanded: true
}

/**
 * 完整的项目 UI hook，包含自动初始化
 * 用于主要的容器组件（如 BrowseView, WorkspaceLayout）
 * 自动从 VaultProvider 获取 vaultId，支持 override 用于特殊场景
 */
export function useVaultUI(vaultIdOverride?: string) {
  const activeVaultId = useActiveVaultIdOptional()
  const vaultId = vaultIdOverride ?? activeVaultId
  if (!vaultId) {
    throw new Error('useVaultUI requires vaultId via parameter or active vault from store')
  }

  // Consolidated state selector - single subscription for all state values
  const projectState = useUIStore(
    useShallow((s) => {
      const project = s.projects[vaultId]
      if (!project) return null
      return {
        selectedDocPath: project.selectedDocPath ?? DEFAULT_PROJECT_STATE.selectedDocPath,
        rightTab: project.rightTab ?? DEFAULT_PROJECT_STATE.rightTab,
        previewTocOpen: project.previewTocOpen ?? DEFAULT_PROJECT_STATE.previewTocOpen,
        activeView: project.activeView ?? DEFAULT_PROJECT_STATE.activeView,
        previewContent: project.previewContent ?? DEFAULT_PROJECT_STATE.previewContent,
        previewToc: project.previewToc ?? DEFAULT_PROJECT_STATE.previewToc,
        activeDoc: project.activeDoc ?? DEFAULT_PROJECT_STATE.activeDoc,
        timeDisplayMode: project.timeDisplayMode ?? DEFAULT_PROJECT_STATE.timeDisplayMode,
        chatPanelTab: project.chatPanelTab ?? DEFAULT_PROJECT_STATE.chatPanelTab,
        showArchivedSessions:
          project.showArchivedSessions ?? DEFAULT_PROJECT_STATE.showArchivedSessions,
        gitSelectedFile: project.gitSelectedFile ?? DEFAULT_PROJECT_STATE.gitSelectedFile,
        gitViewMode: project.gitViewMode ?? DEFAULT_PROJECT_STATE.gitViewMode,
        gitStagedExpanded: project.gitStagedExpanded ?? DEFAULT_PROJECT_STATE.gitStagedExpanded,
        gitUnstagedExpanded:
          project.gitUnstagedExpanded ?? DEFAULT_PROJECT_STATE.gitUnstagedExpanded
      }
    })
  )

  // Consolidated actions selector - single subscription for all actions
  const actions = useUIStore(
    useShallow((s) => ({
      ensure: s.ensure,
      setSelectedDocPath: s.setSelectedDocPath,
      setRightTab: s.setRightTab,
      setPreviewTocOpen: s.setPreviewTocOpen,
      setActiveView: s.setActiveView,
      setPreviewContent: s.setPreviewContent,
      setPreviewToc: s.setPreviewToc,
      setActiveDoc: s.setActiveDoc,
      setTimeDisplayMode: s.setTimeDisplayMode,
      setChatPanelTab: s.setChatPanelTab,
      setShowArchivedSessions: s.setShowArchivedSessions,
      setGitSelectedFile: s.setGitSelectedFile,
      setGitViewMode: s.setGitViewMode,
      setGitStagedExpanded: s.setGitStagedExpanded,
      setGitUnstagedExpanded: s.setGitUnstagedExpanded
    }))
  )

  // Auto-initialize project state if not exists
  useEffect(() => {
    if (!projectState) {
      actions.ensure(vaultId)
    }
  }, [vaultId, projectState, actions])

  // Use default state if project not initialized yet
  const state = projectState ?? DEFAULT_PROJECT_STATE

  // Memoize bound action functions
  const boundActions = useMemo(
    () => ({
      setSelectedDocPath: (path: string | null) => actions.setSelectedDocPath(vaultId, path),
      setRightTab: (tab: RightPanelTab) => actions.setRightTab(vaultId, tab),
      setPreviewTocOpen: (open: boolean) => actions.setPreviewTocOpen(vaultId, open),
      setActiveView: (view: ActivityView) => actions.setActiveView(vaultId, view),
      setPreviewContent: (content: string | null) => actions.setPreviewContent(vaultId, content),
      setPreviewToc: (toc: PreviewTocItem[]) => actions.setPreviewToc(vaultId, toc),
      setActiveDoc: (doc: DocMeta | null) => actions.setActiveDoc(vaultId, doc),
      setTimeDisplayMode: (mode: TimeDisplayMode) => actions.setTimeDisplayMode(vaultId, mode),
      setChatPanelTab: (tab: ChatPanelTab) => actions.setChatPanelTab(vaultId, tab),
      setShowArchivedSessions: (show: boolean) => actions.setShowArchivedSessions(vaultId, show),
      setGitSelectedFile: (file: string | null) => actions.setGitSelectedFile(vaultId, file),
      setGitViewMode: (mode: GitViewMode) => actions.setGitViewMode(vaultId, mode),
      setGitStagedExpanded: (expanded: boolean) => actions.setGitStagedExpanded(vaultId, expanded),
      setGitUnstagedExpanded: (expanded: boolean) =>
        actions.setGitUnstagedExpanded(vaultId, expanded)
    }),
    [vaultId, actions]
  )

  return {
    ...state,
    ...boundActions
  }
}

/**
 * 轻量级的时间显示模式 hook，不包含自动初始化
 * 用于频繁渲染的组件（如 MessageTimestamp），避免重复初始化和过多 selectors
 */
export function useTimeDisplayMode(vaultId: string) {
  return useUIStore(
    useShallow((s) => ({
      timeDisplayMode: s.projects[vaultId]?.timeDisplayMode ?? 'relative',
      setTimeDisplayMode: s.setTimeDisplayMode
    }))
  )
}
