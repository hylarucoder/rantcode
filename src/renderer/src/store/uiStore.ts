import { create } from 'zustand'
import { persist, createJSONStorage, subscribeWithSelector } from 'zustand/middleware'
import { immer } from 'zustand/middleware/immer'
import type { RightPanelTab, ActivityView } from '@/features/workspace/types'
import type { PreviewTocItem } from '@/features/preview/types'
import type { DocMeta } from '@/types'

export type UIProjectState = {
  selectedDocPath: string | null
  rightTab: RightPanelTab
  previewTocOpen: boolean
  activeView: ActivityView
  // 文档预览状态
  previewContent: string | null
  previewToc: PreviewTocItem[]
  // 当前活动文档（用于消除 onDocChange 透传）
  activeDoc: DocMeta | null
  // 时间显示模式
  timeDisplayMode: 'relative' | 'absolute'
  // Sessions/Assistants 面板状态
  chatPanelTab: 'sessions' | 'assistants'
  showArchivedSessions: boolean
  // Git 面板状态
  gitSelectedFile: string | null
  gitViewMode: 'unified' | 'split'
  gitStagedExpanded: boolean
  gitUnstagedExpanded: boolean
}

export interface UIStoreState {
  projects: Record<string, UIProjectState>
  ensure: (vaultId: string, initializer?: () => Partial<UIProjectState>) => void
  setSelectedDocPath: (vaultId: string, path: string | null) => void
  setRightTab: (vaultId: string, tab: RightPanelTab) => void
  setPreviewTocOpen: (vaultId: string, open: boolean) => void
  setActiveView: (vaultId: string, view: ActivityView) => void
  // 文档预览 actions
  setPreviewContent: (vaultId: string, content: string | null) => void
  setPreviewToc: (vaultId: string, toc: PreviewTocItem[]) => void
  // 活动文档 action
  setActiveDoc: (vaultId: string, doc: DocMeta | null) => void
  // 时间显示模式
  setTimeDisplayMode: (vaultId: string, mode: 'relative' | 'absolute') => void
  // Sessions/Assistants 面板
  setChatPanelTab: (vaultId: string, tab: 'sessions' | 'assistants') => void
  setShowArchivedSessions: (vaultId: string, show: boolean) => void
  // Git 面板
  setGitSelectedFile: (vaultId: string, file: string | null) => void
  setGitViewMode: (vaultId: string, mode: 'unified' | 'split') => void
  setGitStagedExpanded: (vaultId: string, expanded: boolean) => void
  setGitUnstagedExpanded: (vaultId: string, expanded: boolean) => void
  reset: (vaultId: string) => void
}

export const defaultUIProjectState = (): UIProjectState => ({
  selectedDocPath: null,
  rightTab: 'preview',
  previewTocOpen: false,
  activeView: 'docs',
  // 文档预览状态
  previewContent: null,
  previewToc: [],
  // 当前活动文档
  activeDoc: null,
  // 时间显示模式
  timeDisplayMode: 'relative',
  // Sessions/Assistants 面板状态
  chatPanelTab: 'sessions',
  showArchivedSessions: false,
  // Git 面板状态
  gitSelectedFile: null,
  gitViewMode: 'unified',
  gitStagedExpanded: true,
  gitUnstagedExpanded: true
})

export const useUIStore = create<UIStoreState>()(
  persist(
    subscribeWithSelector(
      immer<UIStoreState>((set) => ({
        projects: {},
        ensure: (vaultId, initializer) =>
          set((state) => {
            const current = state.projects[vaultId]
            if (current) {
              if (!initializer) return
              const patch = initializer() ?? {}
              Object.assign(current, patch)
              return
            }
            const initial = { ...defaultUIProjectState(), ...initializer?.() }
            state.projects[vaultId] = initial
          }),
        setSelectedDocPath: (vaultId, path) =>
          set((state) => {
            const ws = state.projects[vaultId]
            if (!ws) return
            ws.selectedDocPath = path
          }),
        setRightTab: (vaultId, tab) =>
          set((state) => {
            const ws = state.projects[vaultId]
            if (!ws) return
            ws.rightTab = tab
          }),
        setPreviewTocOpen: (vaultId, open) =>
          set((state) => {
            const ws = state.projects[vaultId]
            if (!ws) return
            ws.previewTocOpen = open
          }),
        setActiveView: (vaultId, view) =>
          set((state) => {
            const ws = state.projects[vaultId]
            if (!ws) return
            ws.activeView = view
          }),
        // 文档预览 actions
        setPreviewContent: (vaultId, content) => {
          const current = useUIStore.getState().projects[vaultId]?.previewContent
          if (current === content) return
          set((state) => {
            const ws = state.projects[vaultId]
            if (!ws) return
            ws.previewContent = content
          })
        },
        setPreviewToc: (vaultId, toc) => {
          // 浅比较数组，避免因新数组引用触发无限循环
          const currentToc = useUIStore.getState().projects[vaultId]?.previewToc
          if (currentToc && currentToc.length === toc.length) {
            let equal = true
            for (let i = 0; i < toc.length; i++) {
              if (currentToc[i] !== toc[i]) {
                equal = false
                break
              }
            }
            if (equal) return
          }
          set((state) => {
            const ws = state.projects[vaultId]
            if (!ws) return
            ws.previewToc = toc
          })
        },
        // 活动文档
        setActiveDoc: (vaultId, doc) =>
          set((state) => {
            const ws = state.projects[vaultId]
            if (!ws) return
            // 只有当文档实际变化时才更新
            if (ws.activeDoc?.path === doc?.path && ws.activeDoc?.content === doc?.content) return
            ws.activeDoc = doc
            // 同时更新 selectedDocPath 和 previewContent
            ws.selectedDocPath = doc?.path ?? null
            ws.previewContent = doc?.content ?? null
          }),
        // Sessions/Assistants 面板
        setChatPanelTab: (vaultId, tab) =>
          set((state) => {
            const ws = state.projects[vaultId]
            if (!ws) return
            ws.chatPanelTab = tab
          }),
        setShowArchivedSessions: (vaultId, show) =>
          set((state) => {
            const ws = state.projects[vaultId]
            if (!ws) return
            ws.showArchivedSessions = show
          }),
        // Git 面板
        setGitSelectedFile: (vaultId, file) =>
          set((state) => {
            const ws = state.projects[vaultId]
            if (!ws) return
            ws.gitSelectedFile = file
          }),
        setGitViewMode: (vaultId, mode) =>
          set((state) => {
            const ws = state.projects[vaultId]
            if (!ws) return
            ws.gitViewMode = mode
          }),
        setGitStagedExpanded: (vaultId, expanded) =>
          set((state) => {
            const ws = state.projects[vaultId]
            if (!ws) return
            ws.gitStagedExpanded = expanded
          }),
        setGitUnstagedExpanded: (vaultId, expanded) =>
          set((state) => {
            const ws = state.projects[vaultId]
            if (!ws) return
            ws.gitUnstagedExpanded = expanded
          }),
        setTimeDisplayMode: (vaultId, mode) =>
          set((state) => {
            const ws = state.projects[vaultId]
            if (!ws) return
            ws.timeDisplayMode = mode
          }),
        reset: (vaultId) =>
          set((state) => {
            delete state.projects[vaultId]
          })
      }))
    ),
    {
      name: 'rantnote.workspace.ui',
      version: 4,
      storage: createJSONStorage(() => localStorage),
      // Only persist preference fields, exclude transient/large data
      partialize: (state) => ({
        projects: Object.fromEntries(
          Object.entries(state.projects).map(([vaultId, project]) => [
            vaultId,
            {
              // Preference fields only
              selectedDocPath: project.selectedDocPath,
              rightTab: project.rightTab,
              previewTocOpen: project.previewTocOpen,
              activeView: project.activeView,
              timeDisplayMode: project.timeDisplayMode,
              chatPanelTab: project.chatPanelTab,
              showArchivedSessions: project.showArchivedSessions,
              gitViewMode: project.gitViewMode
            }
          ])
        )
      })
    }
  )
)
