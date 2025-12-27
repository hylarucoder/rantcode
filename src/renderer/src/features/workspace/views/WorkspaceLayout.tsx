import { useCallback, useEffect, useRef } from 'react'
import { PanelGroup, Panel, PanelResizeHandle } from 'react-resizable-panels'
import { Card } from '@/components/ui/card'
import { RightPanel } from '@/features/workspace/components/RightPanel'
import { ActivityBar } from '@/features/workspace/components/ActivityBar'
import { ProjectSettingsPanel } from '@/features/workspace/components/ProjectSettingsPanel'
import { GitPanel } from '@/features/workspace/components/GitPanel'
import { KanbanPanel } from '@/features/workspace/components/KanbanPanel'
import { DashboardPanel } from '@/features/workspace/components/DashboardPanel'
import { PromptsPanel } from '@/features/workspace/components/PromptsPanel'
import { TopicPoolPanel } from '@/features/workspace/components/topicPool/TopicPoolPanel'
import { ThumbnailPoolPanel } from '@/features/workspace/components/thumbnailPool/ThumbnailPoolPanel'
import { SpecExplorer } from '@/features/spec'
import DocCommandPalette from '@/features/spec/components/DocCommandPalette'
import { fetchFile } from '@/features/spec/api/fs'
import type { ProjectInfo, SpecDocMeta } from '@/types'
import type { PreviewTocItem } from '@/features/preview'
import { useGlobalChatStore } from '@/features/global-chat'
import { FS_BASE_KEYS } from '@shared/constants'
import { useProjectUI } from '@/features/workspace/hooks/useProjectUI'

/**
 * WorkspaceLayout - 项目工作区布局
 *
 * 简化后的布局，聊天功能已移至全局对话面板。
 * 主要提供：工作台、文档浏览、看板、Git、项目设置视图。
 */
export function WorkspaceLayout({
  project,
  onDocChange,
  previewDocPath,
  previewHtml,
  previewRendering,
  previewRef,
  previewToc,
  onTocClick,
  previewTocOpen,
  onTogglePreviewToc,
  onRemoveProject
}: {
  project: ProjectInfo
  onDocChange: (doc: SpecDocMeta | null) => void
  previewDocPath: string | null
  previewHtml: string | null
  previewRendering: boolean
  previewRef: React.RefObject<HTMLDivElement | null>
  previewToc: PreviewTocItem[]
  onTocClick: (index: number) => void
  previewTocOpen: boolean
  onTogglePreviewToc: (open: boolean) => void
  onRemoveProject?: () => void
}) {
  // 使用持久化的活动视图状态，而不是本地 useState
  const { activeView, setActiveView, setSelectedDocPath } = useProjectUI(project.id)

  // 缓存待打开的文档路径，用于视图切换后打开文档
  const pendingDocPathRef = useRef<string | null>(null)

  // 当视图切换到 docs 且有待打开的文档时，打开文档
  useEffect(() => {
    if (activeView === 'docs' && pendingDocPathRef.current) {
      const path = pendingDocPathRef.current
      pendingDocPathRef.current = null
      // 调用 fetchFile 打开文档
      fetchFile({ base: FS_BASE_KEYS.PROJECT_ROOT, path, projectId: project.id })
        .then((file) => {
          const doc: SpecDocMeta = {
            path: file.path,
            content: file.content,
            title: file.path.split('/').pop()
          }
          onDocChange(doc)
          setSelectedDocPath(path)
        })
        .catch((err) => {
          console.error('Failed to open document:', err)
        })
    }
  }, [activeView, onDocChange, project.id, setSelectedDocPath])

  // 处理从 Dashboard 点击采集条目，切换到 Docs 视图并打开文档
  const handleOpenInDocs = useCallback(
    (path: string) => {
      pendingDocPathRef.current = path
      setActiveView('docs')
    },
    [setActiveView]
  )

  // 全局对话面板
  const openGlobalChat = useGlobalChatStore((s) => s.open)
  const setGlobalChatProject = useGlobalChatStore((s) => s.setSelectedProjectId)
  const setReferenceFilePath = useGlobalChatStore((s) => s.setReferenceFilePath)

  // 处理从看板或文档跳转到聊天
  const handleChatWithFile = useCallback(
    (filePath: string) => {
      // 打开全局对话面板，并设置当前项目和引用文件路径
      setGlobalChatProject(project.id)
      setReferenceFilePath(filePath)
      openGlobalChat()
    },
    [project.id, setGlobalChatProject, setReferenceFilePath, openGlobalChat]
  )

  // 处理预览区链接导航
  const handlePreviewNavigate = useCallback(
    async (path: string) => {
      try {
        const file = await fetchFile({ base: FS_BASE_KEYS.RANTNOTE, path, projectId: project.id })
        const doc: SpecDocMeta = {
          path: file.path,
          content: file.content,
          title: file.path.split('/').pop()
        }
        onDocChange(doc)
      } catch (err) {
        console.error('Failed to navigate to document:', err)
      }
    },
    [project.id, onDocChange]
  )

  // Dashboard 视图是全屏的
  if (activeView === 'dashboard') {
    return (
      <div className="flex h-full min-h-0">
        <ActivityBar activeView={activeView} onViewChange={setActiveView} />
        <div className="flex-1 overflow-hidden">
          <DashboardPanel projectId={project.id} onOpenInDocs={handleOpenInDocs} />
        </div>
      </div>
    )
  }

  // Git 视图是全屏的
  if (activeView === 'git') {
    return (
      <div className="flex h-full min-h-0">
        <ActivityBar activeView={activeView} onViewChange={setActiveView} />
        <div className="flex-1 overflow-hidden">
          <GitPanel projectId={project.id} />
        </div>
      </div>
    )
  }

  // 看板视图是全屏的
  if (activeView === 'kanban') {
    return (
      <div className="flex h-full min-h-0">
        <ActivityBar activeView={activeView} onViewChange={setActiveView} />
        <div className="flex-1 overflow-hidden">
          <KanbanPanel projectId={project.id} onChatWithFile={handleChatWithFile} />
        </div>
      </div>
    )
  }

  // 提示词视图是全屏的
  if (activeView === 'prompts') {
    return (
      <div className="flex h-full min-h-0">
        <ActivityBar activeView={activeView} onViewChange={setActiveView} />
        <div className="flex-1 overflow-hidden">
          <PromptsPanel />
        </div>
      </div>
    )
  }

  // 选题池视图是全屏的
  if (activeView === 'topic-pool') {
    return (
      <div className="flex h-full min-h-0">
        <ActivityBar activeView={activeView} onViewChange={setActiveView} />
        <div className="flex-1 overflow-hidden">
          <TopicPoolPanel projectId={project.id} />
        </div>
      </div>
    )
  }

  // 缩略图池视图是全屏的
  if (activeView === 'thumbnail-pool') {
    return (
      <div className="flex h-full min-h-0">
        <ActivityBar activeView={activeView} onViewChange={setActiveView} />
        <div className="flex-1 overflow-hidden">
          <ThumbnailPoolPanel projectId={project.id} />
        </div>
      </div>
    )
  }

  // 设置视图是全屏的
  if (activeView === 'settings') {
    return (
      <div className="flex h-full min-h-0">
        <ActivityBar activeView={activeView} onViewChange={setActiveView} />
        <div className="flex-1 overflow-auto">
          <ProjectSettingsPanel project={project} onRemoveProject={onRemoveProject} />
        </div>
      </div>
    )
  }

  // 文档视图：左侧文件树 + 右侧预览
  return (
    <div className="flex h-full min-h-0">
      {/* Activity Bar - 左侧图标栏 */}
      <ActivityBar activeView={activeView} onViewChange={setActiveView} />

      {/* Main content area */}
      <PanelGroup direction="horizontal" className="flex h-full min-h-0 flex-1 bg-transparent pr-4">
        {/* Global docs command palette (Cmd/Ctrl + K) */}
        <DocCommandPalette onDocChange={onDocChange} />

        {/* Left: Document Explorer */}
        <Panel defaultSize={30} minSize={20} className="flex min-h-0 min-w-[220px]">
          <div className="flex min-h-0 flex-1 items-stretch [&>*]:w-full">
            <SpecExplorer
              showPreview={false}
              onDocChange={onDocChange}
              onChatWithFile={handleChatWithFile}
            />
          </div>
        </Panel>
        <PanelResizeHandle className="w-px bg-border/70 hover:bg-primary/50 data-[resize-handle-active]:bg-primary" />

        {/* Right: File preview */}
        <Panel defaultSize={70} minSize={40} className="flex min-h-0">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <Card className="relative flex min-h-0 flex-1 flex-col gap-3 rounded-none border-0 px-3 pb-0 pt-3 shadow-none">
              <RightPanel
                docPath={previewDocPath}
                previewHtml={previewHtml}
                previewRendering={previewRendering}
                previewRef={previewRef}
                previewToc={previewToc}
                tocOpen={previewTocOpen}
                onToggleToc={onTogglePreviewToc}
                onTocClick={onTocClick}
                onNavigate={handlePreviewNavigate}
              />
            </Card>
          </div>
        </Panel>
      </PanelGroup>
    </div>
  )
}
