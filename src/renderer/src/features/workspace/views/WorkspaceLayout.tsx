import { useCallback, useEffect, useRef } from 'react'
import { PanelGroup, Panel, PanelResizeHandle } from 'react-resizable-panels'
import { Card } from '@/components/ui/card'
import { DashboardPanel } from '@/features/vault-dashboard'
import { GitPanel } from '@/features/vault-git'
import { KanbanPanel } from '@/features/vault-kanban'
import { PromptsPanel } from '@/features/vault-prompts'
import { TopicPoolPanel } from '@/features/vault-topic-pool'
import { ThumbnailPoolPanel } from '@/features/vault-thumbnail-pool'
import { YouTubePanel } from '@/features/vault-youtube'
import { SkillsPanel } from '@/features/vault-skills'
import { AgentsPanel } from '@/features/vault-agents'
import { McpPanel } from '@/features/vault-mcp'
import { CommandsPanel } from '@/features/vault-commands'
import { PlaybooksPanel } from '@/features/vault-playbooks'
import { ProjectsPanel } from '@/features/vault-projects'
import { RightPanel } from '@/features/workspace/components/RightPanel'
import { ActivityBar } from '@/features/workspace/components/ActivityBar'
import { ProjectSettingsPanel } from '@/features/workspace/components/ProjectSettingsPanel'
import { DocExplorer } from '@/features/docs'
import DocCommandPalette from '@/features/docs/components/DocCommandPalette'
import { fetchFile } from '@/features/docs/api/fs'
import type { DocMeta } from '@/types'
import { useQuickAssistantStore } from '@/features/quick-assistant'
import { FS_BASE_KEYS } from '@shared/constants'
import { useVaultUI } from '@/features/workspace/hooks/useVaultUI'
import { useActiveVaultId } from '@/app/hooks'

/**
 * WorkspaceLayout - 项目工作区布局
 *
 * 简化后的布局，聊天功能已移至全局对话面板。
 * 主要提供：工作台、文档浏览、看板、Git、项目设置视图。
 */
export function WorkspaceLayout({
  onDocChange
}: {
  onDocChange: (doc: DocMeta | null) => void
}) {
  const vaultId = useActiveVaultId()

  // 从 store 读取 UI 状态（包括预览状态）
  const {
    activeView,
    setActiveView,
    setSelectedDocPath
  } = useVaultUI(vaultId)

  // 缓存待打开的文档路径，用于视图切换后打开文档
  const pendingDocPathRef = useRef<string | null>(null)

  // 当视图切换到 docs 且有待打开的文档时，打开文档
  useEffect(() => {
    if (activeView === 'docs' && pendingDocPathRef.current) {
      const path = pendingDocPathRef.current
      pendingDocPathRef.current = null
      // 调用 fetchFile 打开文档
      fetchFile({ base: FS_BASE_KEYS.VAULT_ROOT, path, vaultId })
        .then((file) => {
          const doc: DocMeta = {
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
  }, [activeView, onDocChange, vaultId, setSelectedDocPath])

  // 处理从 Dashboard 点击采集条目，切换到 Docs 视图并打开文档
  const handleOpenInDocs = useCallback(
    (path: string) => {
      pendingDocPathRef.current = path
      setActiveView('docs')
    },
    [setActiveView]
  )

  // 全局对话面板
  const openQuickAssistant = useQuickAssistantStore((s) => s.open)
  const setQuickAssistantProject = useQuickAssistantStore((s) => s.setSelectedProjectId)
  const setReferenceFilePath = useQuickAssistantStore((s) => s.setReferenceFilePath)

  // 处理从看板或文档跳转到聊天
  const handleChatWithFile = useCallback(
    (filePath: string) => {
      // 打开全局对话面板，并设置当前项目和引用文件路径
      setQuickAssistantProject(vaultId)
      setReferenceFilePath(filePath)
      openQuickAssistant()
    },
    [vaultId, setQuickAssistantProject, setReferenceFilePath, openQuickAssistant]
  )

  // 处理预览区链接导航
  const handlePreviewNavigate = useCallback(
    async (path: string) => {
      try {
        const file = await fetchFile({ base: FS_BASE_KEYS.RANTNOTE, path, vaultId })
        const doc: DocMeta = {
          path: file.path,
          content: file.content,
          title: file.path.split('/').pop()
        }
        onDocChange(doc)
      } catch (err) {
        console.error('Failed to navigate to document:', err)
      }
    },
    [vaultId, onDocChange]
  )

  // Dashboard 视图是全屏的
  if (activeView === 'dashboard') {
    return (
      <div className="flex h-full min-h-0">
        <ActivityBar activeView={activeView} onViewChange={setActiveView} />
        <div className="flex-1 overflow-hidden">
          <DashboardPanel onOpenInDocs={handleOpenInDocs} onNavigateToProjects={() => setActiveView('projects')} />
        </div>
      </div>
    )
  }

  // 项目视图是全屏的
  if (activeView === 'projects') {
    return (
      <div className="flex h-full min-h-0">
        <ActivityBar activeView={activeView} onViewChange={setActiveView} />
        <div className="flex-1 overflow-hidden">
          <ProjectsPanel />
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
          <GitPanel />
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
          <KanbanPanel onChatWithFile={handleChatWithFile} />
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
          <TopicPoolPanel />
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
          <ThumbnailPoolPanel />
        </div>
      </div>
    )
  }

  // YouTube 视图是全屏的
  if (activeView === 'youtube') {
    return (
      <div className="flex h-full min-h-0">
        <ActivityBar activeView={activeView} onViewChange={setActiveView} />
        <div className="flex-1 overflow-hidden">
          <YouTubePanel />
        </div>
      </div>
    )
  }

  // Skills 视图是全屏的
  if (activeView === 'skills') {
    return (
      <div className="flex h-full min-h-0">
        <ActivityBar activeView={activeView} onViewChange={setActiveView} />
        <div className="flex-1 overflow-hidden">
          <SkillsPanel />
        </div>
      </div>
    )
  }

  // Agents 视图是全屏的
  if (activeView === 'agents') {
    return (
      <div className="flex h-full min-h-0">
        <ActivityBar activeView={activeView} onViewChange={setActiveView} />
        <div className="flex-1 overflow-hidden">
          <AgentsPanel />
        </div>
      </div>
    )
  }

  // MCP 视图是全屏的
  if (activeView === 'mcp') {
    return (
      <div className="flex h-full min-h-0">
        <ActivityBar activeView={activeView} onViewChange={setActiveView} />
        <div className="flex-1 overflow-hidden">
          <McpPanel />
        </div>
      </div>
    )
  }

  // Commands 视图是全屏的
  if (activeView === 'commands') {
    return (
      <div className="flex h-full min-h-0">
        <ActivityBar activeView={activeView} onViewChange={setActiveView} />
        <div className="flex-1 overflow-hidden">
          <CommandsPanel />
        </div>
      </div>
    )
  }

  // Playbooks 视图是全屏的
  if (activeView === 'playbooks') {
    return (
      <div className="flex h-full min-h-0">
        <ActivityBar activeView={activeView} onViewChange={setActiveView} />
        <div className="flex-1 overflow-hidden">
          <PlaybooksPanel />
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
          <ProjectSettingsPanel />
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
            <DocExplorer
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
                vaultId={vaultId}
                onDocChange={onDocChange}
                onNavigate={(path) => void handlePreviewNavigate(path)}
              />
            </Card>
          </div>
        </Panel>
      </PanelGroup>
    </div>
  )
}
