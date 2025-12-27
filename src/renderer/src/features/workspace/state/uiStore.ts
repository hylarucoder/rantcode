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
  ensure: (projectId: string, initializer?: () => Partial<UIProjectState>) => void
  setSelectedDocPath: (projectId: string, path: string | null) => void
  setRightTab: (projectId: string, tab: RightPanelTab) => void
  setPreviewTocOpen: (projectId: string, open: boolean) => void
  setActiveView: (projectId: string, view: ActivityView) => void
  // 文档预览 actions
  setPreviewHtml: (projectId: string, html: string | null) => void
  setPreviewRendering: (projectId: string, rendering: boolean) => void
  setPreviewToc: (projectId: string, toc: PreviewTocItem[]) => void
  // 时间显示模式
  setTimeDisplayMode: (projectId: string, mode: 'relative' | 'absolute') => void
  // Sessions/Assistants 面板
  setChatPanelTab: (projectId: string, tab: 'sessions' | 'assistants') => void
  setShowArchivedSessions: (projectId: string, show: boolean) => void
  // Git 面板
  setGitSelectedFile: (projectId: string, file: string | null) => void
  setGitViewMode: (projectId: string, mode: 'unified' | 'split') => void
  setGitStagedExpanded: (projectId: string, expanded: boolean) => void
  setGitUnstagedExpanded: (projectId: string, expanded: boolean) => void
  reset: (projectId: string) => void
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

export const useProjectUIStore = create<UIStoreState>()(
  persist(
    subscribeWithSelector(
      immer<UIStoreState>((set) => ({
        projects: {},
        ensure: (projectId, initializer) =>
          set((state) => {
            const current = state.projects[projectId]
            if (current) {
              if (!initializer) return
              const patch = initializer() ?? {}
              Object.assign(current, patch)
              return
            }
            const initial = { ...defaultUIProjectState(), ...initializer?.() }
            state.projects[projectId] = initial
          }),
        setSelectedDocPath: (projectId, path) =>
          set((state) => {
            const ws = state.projects[projectId]
            if (!ws) return
            ws.selectedDocPath = path
          }),
        setRightTab: (projectId, tab) =>
          set((state) => {
            const ws = state.projects[projectId]
            if (!ws) return
            ws.rightTab = tab
          }),
        setPreviewTocOpen: (projectId, open) =>
          set((state) => {
            const ws = state.projects[projectId]
            if (!ws) return
            ws.previewTocOpen = open
          }),
        setActiveView: (projectId, view) =>
          set((state) => {
            const ws = state.projects[projectId]
            if (!ws) return
            ws.activeView = view
          }),
        // 文档预览 actions
        setPreviewHtml: (projectId, html) => {
          const current = useProjectUIStore.getState().projects[projectId]?.previewHtml
          if (current === html) return
          set((state) => {
            const ws = state.projects[projectId]
            if (!ws) return
            ws.previewHtml = html
          })
        },
        setPreviewRendering: (projectId, rendering) => {
          const current = useProjectUIStore.getState().projects[projectId]?.previewRendering
          if (current === rendering) return
          set((state) => {
            const ws = state.projects[projectId]
            if (!ws) return
            ws.previewRendering = rendering
          })
        },
        setPreviewToc: (projectId, toc) => {
          // 浅比较数组，避免因新数组引用触发无限循环
          const currentToc = useProjectUIStore.getState().projects[projectId]?.previewToc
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
            const ws = state.projects[projectId]
            if (!ws) return
            ws.previewToc = toc
          })
        },
        // Sessions/Assistants 面板
        setChatPanelTab: (projectId, tab) =>
          set((state) => {
            const ws = state.projects[projectId]
            if (!ws) return
            ws.chatPanelTab = tab
          }),
        setShowArchivedSessions: (projectId, show) =>
          set((state) => {
            const ws = state.projects[projectId]
            if (!ws) return
            ws.showArchivedSessions = show
          }),
        // Git 面板
        setGitSelectedFile: (projectId, file) =>
          set((state) => {
            const ws = state.projects[projectId]
            if (!ws) return
            ws.gitSelectedFile = file
          }),
        setGitViewMode: (projectId, mode) =>
          set((state) => {
            const ws = state.projects[projectId]
            if (!ws) return
            ws.gitViewMode = mode
          }),
        setGitStagedExpanded: (projectId, expanded) =>
          set((state) => {
            const ws = state.projects[projectId]
            if (!ws) return
            ws.gitStagedExpanded = expanded
          }),
        setGitUnstagedExpanded: (projectId, expanded) =>
          set((state) => {
            const ws = state.projects[projectId]
            if (!ws) return
            ws.gitUnstagedExpanded = expanded
          }),
        setTimeDisplayMode: (projectId, mode) =>
          set((state) => {
            const ws = state.projects[projectId]
            if (!ws) return
            ws.timeDisplayMode = mode
          }),
        reset: (projectId) =>
          set((state) => {
            delete state.projects[projectId]
          })
      }))
    ),
    {
      name: 'rantnote.workspace.ui',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ projects: state.projects })
    }
  )
)
