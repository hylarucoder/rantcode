import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import type { ProjectInfo } from '@/types'
import { WorkspaceLayout } from '@/features/workspace/views/WorkspaceLayout'
import { usePreviewDocument } from '@/features/preview'
import { useProjectUI } from '@/features/workspace/hooks/useProjectUI'
import { useProjects } from '@/app/providers'

interface SessionsViewProps {
  project: ProjectInfo
}

/**
 * SessionsView - 项目工作区视图
 *
 * 注：虽然名字叫 SessionsView，但聊天功能已移至全局对话面板。
 * 这里主要处理文档预览相关的逻辑。
 *
 * TODO: 考虑重命名为 BrowseView 或 WorkspaceView
 */
export default function SessionsView({ project }: SessionsViewProps) {
  const navigate = useNavigate()
  const { removeProject } = useProjects()

  const projectId = project.id
  const {
    selectedDocPath,
    setSelectedDocPath,
    previewTocOpen,
    setPreviewTocOpen,
    setPreviewHtml,
    setPreviewRendering,
    setPreviewToc
  } = useProjectUI(projectId)

  const {
    html: previewHtml,
    rendering: previewRendering,
    toc: previewToc,
    previewRef,
    onDocChange: handlePreviewDocChange,
    onTocClick: handlePreviewTocClick
  } = usePreviewDocument({
    onDocPathChange: (path) => setSelectedDocPath(path)
  })

  // 同步预览状态到 store（让其他组件可以访问）
  useEffect(() => {
    setPreviewHtml(previewHtml)
    setPreviewRendering(previewRendering)
    setPreviewToc(previewToc)
  }, [previewHtml, previewRendering, previewToc, setPreviewHtml, setPreviewRendering, setPreviewToc])

  const handleRemoveProject = async () => {
    if (!project) return
    const ok = window.confirm(
      `确定要从列表中移除 ${project.name || project.repoPath} 吗？文件仍保留在磁盘上。`
    )
    if (!ok) return
    await removeProject(project.id)
    navigate('/')
  }

  return (
    <WorkspaceLayout
      project={project}
      onDocChange={handlePreviewDocChange}
      onRemoveProject={handleRemoveProject}
    />
  )
}
