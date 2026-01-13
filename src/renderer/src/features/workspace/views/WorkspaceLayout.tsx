import { useCallback, useEffect, useRef } from 'react'
import { Group, Panel, Separator } from 'react-resizable-panels'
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
import { fetchFile } from '@/features/docs/api/fsApi'
import type { DocMeta } from '@/types'
import { useQuickAssistantStore } from '@/features/quick-assistant'
import { FS_BASE_KEYS } from '@shared/constants'
import { useVaultUI } from '@/hooks/useVaultUI'
import { useActiveVaultId } from '@/hooks'

/**
 * WorkspaceLayout - 项目工作区布局
 *
 * 简化后的布局，聊天功能已移至全局对话面板。
 * 主要提供：工作台、文档浏览、看板、Git、项目设置视图。
 */
export function WorkspaceLayout({ onDocChange }: { onDocChange: (doc: DocMeta | null) => void }) {
  const vaultId = useActiveVaultId()

  // 从 store 读取 UI 状态（包括预览状态）
  const { activeView, setActiveView, setSelectedDocPath } = useVaultUI(vaultId)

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

  // 全屏视图配置表
  const fullscreenViews: Record<string, { component: React.ReactNode; overflow?: string }> = {
    dashboard: {
      component: (
        <DashboardPanel
          onOpenInDocs={handleOpenInDocs}
          onNavigateToProjects={() => setActiveView('projects')}
        />
      )
    },
    projects: { component: <ProjectsPanel /> },
    git: { component: <GitPanel /> },
    kanban: { component: <KanbanPanel onChatWithFile={handleChatWithFile} /> },
    prompts: { component: <PromptsPanel /> },
    'topic-pool': { component: <TopicPoolPanel /> },
    'thumbnail-pool': { component: <ThumbnailPoolPanel /> },
    youtube: { component: <YouTubePanel /> },
    skills: { component: <SkillsPanel /> },
    agents: { component: <AgentsPanel /> },
    mcp: { component: <McpPanel /> },
    commands: { component: <CommandsPanel /> },
    playbooks: { component: <PlaybooksPanel /> },
    settings: { component: <ProjectSettingsPanel />, overflow: 'overflow-auto' }
  }

  // 渲染全屏视图
  const viewConfig = fullscreenViews[activeView]
  if (viewConfig) {
    return (
      <div className="flex h-full min-h-0">
        <ActivityBar activeView={activeView} onViewChange={setActiveView} />
        <div className={`flex-1 ${viewConfig.overflow || 'overflow-hidden'}`}>
          {viewConfig.component}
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
      <Group orientation="horizontal" className="flex h-full min-h-0 flex-1 bg-transparent pr-4">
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
        <Separator className="w-px bg-border/70 hover:bg-primary/50 data-[separator-active]:bg-primary" />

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
      </Group>
    </div>
  )
}
