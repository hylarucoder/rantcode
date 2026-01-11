import { useEffect } from 'react'
import type { RightPanelTab, ActivityView } from '@/features/workspace/types'
import type { PreviewTocItem } from '@/features/preview/types'
import { useVaultUIStore } from '../state/uiStore'
import { useActiveVaultIdOptional } from '@/app/hooks/useActiveVault'

// Stable empty array reference to avoid infinite loops in selectors
const EMPTY_TOC: PreviewTocItem[] = []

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
  // 检查项目是否已存在，用于初始化判断
  const projectExists = useVaultUIStore((s) => !!s.projects[vaultId])

  const selectedDocPath = useVaultUIStore((s) => s.projects[vaultId]?.selectedDocPath ?? null)
  const rightTab = useVaultUIStore((s) => s.projects[vaultId]?.rightTab ?? 'preview')
  const previewTocOpen = useVaultUIStore((s) => s.projects[vaultId]?.previewTocOpen ?? false)
  const activeView = useVaultUIStore((s) => s.projects[vaultId]?.activeView ?? 'docs')
  // 文档预览状态
  const previewHtml = useVaultUIStore((s) => s.projects[vaultId]?.previewHtml ?? null)
  const previewRendering = useVaultUIStore((s) => s.projects[vaultId]?.previewRendering ?? false)
  const previewToc = useVaultUIStore((s) => s.projects[vaultId]?.previewToc ?? EMPTY_TOC)
  // 时间显示模式
  const timeDisplayMode = useVaultUIStore((s) => s.projects[vaultId]?.timeDisplayMode ?? 'relative')
  // Sessions/Assistants 面板状态
  const chatPanelTab = useVaultUIStore((s) => s.projects[vaultId]?.chatPanelTab ?? 'sessions')
  const showArchivedSessions = useVaultUIStore(
    (s) => s.projects[vaultId]?.showArchivedSessions ?? false
  )
  // Git 面板状态
  const gitSelectedFile = useVaultUIStore((s) => s.projects[vaultId]?.gitSelectedFile ?? null)
  const gitViewMode = useVaultUIStore((s) => s.projects[vaultId]?.gitViewMode ?? 'unified')
  const gitStagedExpanded = useVaultUIStore((s) => s.projects[vaultId]?.gitStagedExpanded ?? true)
  const gitUnstagedExpanded = useVaultUIStore(
    (s) => s.projects[vaultId]?.gitUnstagedExpanded ?? true
  )

  const setSelectedDocPath = useVaultUIStore((s) => s.setSelectedDocPath)
  const setRightTab = useVaultUIStore((s) => s.setRightTab)
  const setPreviewTocOpen = useVaultUIStore((s) => s.setPreviewTocOpen)
  const setActiveView = useVaultUIStore((s) => s.setActiveView)
  // 文档预览 actions
  const setPreviewHtml = useVaultUIStore((s) => s.setPreviewHtml)
  const setPreviewRendering = useVaultUIStore((s) => s.setPreviewRendering)
  const setPreviewToc = useVaultUIStore((s) => s.setPreviewToc)
  // 时间显示模式 actions
  const setTimeDisplayMode = useVaultUIStore((s) => s.setTimeDisplayMode)
  // Sessions/Assistants 面板
  const setChatPanelTab = useVaultUIStore((s) => s.setChatPanelTab)
  const setShowArchivedSessions = useVaultUIStore((s) => s.setShowArchivedSessions)
  // Git 面板
  const setGitSelectedFile = useVaultUIStore((s) => s.setGitSelectedFile)
  const setGitViewMode = useVaultUIStore((s) => s.setGitViewMode)
  const setGitStagedExpanded = useVaultUIStore((s) => s.setGitStagedExpanded)
  const setGitUnstagedExpanded = useVaultUIStore((s) => s.setGitUnstagedExpanded)
  const ensure = useVaultUIStore((s) => s.ensure)

  useEffect(() => {
    if (!projectExists) {
      ensure(vaultId)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vaultId, projectExists])

  return {
    selectedDocPath,
    rightTab,
    previewTocOpen,
    activeView,
    // 文档预览状态
    previewHtml,
    previewRendering,
    previewToc,
    // 时间显示模式
    timeDisplayMode,
    // Sessions/Assistants 面板
    chatPanelTab,
    showArchivedSessions,
    // Git 面板
    gitSelectedFile,
    gitViewMode,
    gitStagedExpanded,
    gitUnstagedExpanded,
    // Actions
    setSelectedDocPath: (path: string | null) => setSelectedDocPath(vaultId, path),
    setRightTab: (tab: RightPanelTab) => setRightTab(vaultId, tab),
    setPreviewTocOpen: (open: boolean) => setPreviewTocOpen(vaultId, open),
    setActiveView: (view: ActivityView) => setActiveView(vaultId, view),
    setPreviewHtml: (html: string | null) => setPreviewHtml(vaultId, html),
    setPreviewRendering: (rendering: boolean) => setPreviewRendering(vaultId, rendering),
    setPreviewToc: (toc: PreviewTocItem[]) => setPreviewToc(vaultId, toc),
    setTimeDisplayMode: (mode: 'relative' | 'absolute') => setTimeDisplayMode(vaultId, mode),
    setChatPanelTab: (tab: 'sessions' | 'assistants') => setChatPanelTab(vaultId, tab),
    setShowArchivedSessions: (show: boolean) => setShowArchivedSessions(vaultId, show),
    setGitSelectedFile: (file: string | null) => setGitSelectedFile(vaultId, file),
    setGitViewMode: (mode: 'unified' | 'split') => setGitViewMode(vaultId, mode),
    setGitStagedExpanded: (expanded: boolean) => setGitStagedExpanded(vaultId, expanded),
    setGitUnstagedExpanded: (expanded: boolean) => setGitUnstagedExpanded(vaultId, expanded)
  }
}

/**
 * 轻量级的时间显示模式 hook，不包含自动初始化
 * 用于频繁渲染的组件（如 MessageTimestamp），避免重复初始化和过多 selectors
 */
export function useTimeDisplayMode(vaultId: string) {
  const timeDisplayMode = useVaultUIStore((s) => s.projects[vaultId]?.timeDisplayMode ?? 'relative')
  const setTimeDisplayMode = useVaultUIStore((s) => s.setTimeDisplayMode)

  return { timeDisplayMode, setTimeDisplayMode }
}
