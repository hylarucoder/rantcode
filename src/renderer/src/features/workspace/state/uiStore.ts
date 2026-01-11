import { create } from 'zustand'
import { persist, createJSONStorage, subscribeWithSelector } from 'zustand/middleware'
import { immer } from 'zustand/middleware/immer'
import type { RightPanelTab, ActivityView } from '@/features/workspace/types'
import type { PreviewTocItem } from '@/features/preview/types'

export type UIProjectState = {
  selectedDocPath: string | null
  rightTab: RightPanelTab
  previewTocOpen: boolean
  activeView: ActivityView
  // 文档预览状态
  previewHtml: string | null
  previewRendering: boolean
  previewToc: PreviewTocItem[]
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
  setPreviewHtml: (vaultId: string, html: string | null) => void
  setPreviewRendering: (vaultId: string, rendering: boolean) => void
  setPreviewToc: (vaultId: string, toc: PreviewTocItem[]) => void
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
  previewHtml: null,
  previewRendering: false,
  previewToc: [],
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

export const useVaultUIStore = create<UIStoreState>()(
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
        setPreviewHtml: (vaultId, html) => {
          const current = useVaultUIStore.getState().projects[vaultId]?.previewHtml
          if (current === html) return
          set((state) => {
            const ws = state.projects[vaultId]
            if (!ws) return
            ws.previewHtml = html
          })
        },
        setPreviewRendering: (vaultId, rendering) => {
          const current = useVaultUIStore.getState().projects[vaultId]?.previewRendering
          if (current === rendering) return
          set((state) => {
            const ws = state.projects[vaultId]
            if (!ws) return
            ws.previewRendering = rendering
          })
        },
        setPreviewToc: (vaultId, toc) => {
          // 浅比较数组，避免因新数组引用触发无限循环
          const currentToc = useVaultUIStore.getState().projects[vaultId]?.previewToc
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
      version: 2,
      storage: createJSONStorage(() => localStorage),
      // Only persist preference fields, exclude transient/large data
      partialize: (state) => ({
        projects: Object.fromEntries(
          Object.entries(state.projects).map(([vaultId, project]) => [
            vaultId,
            {
              // Preference fields only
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
      }),
      // Migration from v1 (full state) to v2 (preferences only)
      migrate: (persistedState: unknown, version: number) => {
        if (version === 1) {
          // v1 stored everything, we need to strip transient fields
          const state = persistedState as { projects: Record<string, UIProjectState> }
          const migratedProjects: Record<string, Partial<UIProjectState>> = {}
          for (const [vaultId, project] of Object.entries(state.projects || {})) {
            migratedProjects[vaultId] = {
              rightTab: project.rightTab,
              previewTocOpen: project.previewTocOpen,
              activeView: project.activeView,
              timeDisplayMode: project.timeDisplayMode,
              chatPanelTab: project.chatPanelTab,
              showArchivedSessions: project.showArchivedSessions,
              gitViewMode: project.gitViewMode
            }
          }
          return { ...state, projects: migratedProjects }
        }
        return persistedState as UIStoreState
      }
    }
  )
)
