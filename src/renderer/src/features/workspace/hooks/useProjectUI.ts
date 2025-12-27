import { useEffect } from 'react'
import type { RightPanelTab, ActivityView } from '@/features/workspace/types'
import type { PreviewTocItem } from '@/features/preview/types'
import { useProjectUIStore } from '../state/uiStore'

/**
 * 完整的项目 UI hook，包含自动初始化
 * 用于主要的容器组件（如 SessionsView, WorkspaceLayout）
 */
export function useProjectUI(projectId: string) {
  // 检查项目是否已存在，用于初始化判断
  const projectExists = useProjectUIStore((s) => !!s.projects[projectId])

  const selectedDocPath = useProjectUIStore((s) => s.projects[projectId]?.selectedDocPath ?? null)
  const rightTab = useProjectUIStore((s) => s.projects[projectId]?.rightTab ?? 'preview')
  const previewTocOpen = useProjectUIStore((s) => s.projects[projectId]?.previewTocOpen ?? false)
  const activeView = useProjectUIStore((s) => s.projects[projectId]?.activeView ?? 'docs')
  // 文档预览状态
  const previewHtml = useProjectUIStore((s) => s.projects[projectId]?.previewHtml ?? null)
  const previewRendering = useProjectUIStore((s) => s.projects[projectId]?.previewRendering ?? false)
  const previewToc = useProjectUIStore((s) => s.projects[projectId]?.previewToc ?? [])
  // 时间显示模式
  const timeDisplayMode = useProjectUIStore(
    (s) => s.projects[projectId]?.timeDisplayMode ?? 'relative'
  )
  // Sessions/Assistants 面板状态
  const chatPanelTab = useProjectUIStore((s) => s.projects[projectId]?.chatPanelTab ?? 'sessions')
  const showArchivedSessions = useProjectUIStore(
    (s) => s.projects[projectId]?.showArchivedSessions ?? false
  )
  // Git 面板状态
  const gitSelectedFile = useProjectUIStore((s) => s.projects[projectId]?.gitSelectedFile ?? null)
  const gitViewMode = useProjectUIStore((s) => s.projects[projectId]?.gitViewMode ?? 'unified')
  const gitStagedExpanded = useProjectUIStore(
    (s) => s.projects[projectId]?.gitStagedExpanded ?? true
  )
  const gitUnstagedExpanded = useProjectUIStore(
    (s) => s.projects[projectId]?.gitUnstagedExpanded ?? true
  )

  const setSelectedDocPath = useProjectUIStore((s) => s.setSelectedDocPath)
  const setRightTab = useProjectUIStore((s) => s.setRightTab)
  const setPreviewTocOpen = useProjectUIStore((s) => s.setPreviewTocOpen)
  const setActiveView = useProjectUIStore((s) => s.setActiveView)
  // 文档预览 actions
  const setPreviewHtml = useProjectUIStore((s) => s.setPreviewHtml)
  const setPreviewRendering = useProjectUIStore((s) => s.setPreviewRendering)
  const setPreviewToc = useProjectUIStore((s) => s.setPreviewToc)
  // 时间显示模式 actions
  const setTimeDisplayMode = useProjectUIStore((s) => s.setTimeDisplayMode)
  // Sessions/Assistants 面板
  const setChatPanelTab = useProjectUIStore((s) => s.setChatPanelTab)
  const setShowArchivedSessions = useProjectUIStore((s) => s.setShowArchivedSessions)
  // Git 面板
  const setGitSelectedFile = useProjectUIStore((s) => s.setGitSelectedFile)
  const setGitViewMode = useProjectUIStore((s) => s.setGitViewMode)
  const setGitStagedExpanded = useProjectUIStore((s) => s.setGitStagedExpanded)
  const setGitUnstagedExpanded = useProjectUIStore((s) => s.setGitUnstagedExpanded)
  const ensure = useProjectUIStore((s) => s.ensure)

  useEffect(() => {
    if (!projectExists) {
      ensure(projectId)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, projectExists])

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
    setSelectedDocPath: (path: string | null) => setSelectedDocPath(projectId, path),
    setRightTab: (tab: RightPanelTab) => setRightTab(projectId, tab),
    setPreviewTocOpen: (open: boolean) => setPreviewTocOpen(projectId, open),
    setActiveView: (view: ActivityView) => setActiveView(projectId, view),
    setPreviewHtml: (html: string | null) => setPreviewHtml(projectId, html),
    setPreviewRendering: (rendering: boolean) => setPreviewRendering(projectId, rendering),
    setPreviewToc: (toc: PreviewTocItem[]) => setPreviewToc(projectId, toc),
    setTimeDisplayMode: (mode: 'relative' | 'absolute') => setTimeDisplayMode(projectId, mode),
    setChatPanelTab: (tab: 'sessions' | 'assistants') => setChatPanelTab(projectId, tab),
    setShowArchivedSessions: (show: boolean) => setShowArchivedSessions(projectId, show),
    setGitSelectedFile: (file: string | null) => setGitSelectedFile(projectId, file),
    setGitViewMode: (mode: 'unified' | 'split') => setGitViewMode(projectId, mode),
    setGitStagedExpanded: (expanded: boolean) => setGitStagedExpanded(projectId, expanded),
    setGitUnstagedExpanded: (expanded: boolean) => setGitUnstagedExpanded(projectId, expanded)
  }
}

/**
 * 轻量级的时间显示模式 hook，不包含自动初始化
 * 用于频繁渲染的组件（如 MessageTimestamp），避免重复初始化和过多 selectors
 */
export function useTimeDisplayMode(projectId: string) {
  const timeDisplayMode = useProjectUIStore(
    (s) => s.projects[projectId]?.timeDisplayMode ?? 'relative'
  )
  const setTimeDisplayMode = useProjectUIStore((s) => s.setTimeDisplayMode)

  return { timeDisplayMode, setTimeDisplayMode }
}
