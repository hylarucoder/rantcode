import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { WorkspaceLayout } from '@/features/workspace/views/WorkspaceLayout'
import { usePreviewDocument } from '@/features/preview'
import { useVaultUI } from '@/features/workspace/hooks/useVaultUI'
import { useVault } from '@/app/providers'

/**
 * BrowseView - 文档浏览视图
 *
 * 项目工作区的主视图，处理文档预览相关的逻辑。
 * 聊天功能已移至全局对话面板。
 */
export default function BrowseView() {
  const navigate = useNavigate()
  const { vaultId } = useVault()

  const {
    setSelectedDocPath,
    setPreviewHtml,
    setPreviewRendering,
    setPreviewToc
  } = useVaultUI(vaultId)

  const {
    html: previewHtml,
    rendering: previewRendering,
    toc: previewToc,
    onDocChange: handlePreviewDocChange
  } = usePreviewDocument({
    onDocPathChange: (path) => setSelectedDocPath(path)
  })

  // 同步预览状态到 store（让其他组件可以访问）
  useEffect(() => {
    setPreviewHtml(previewHtml)
    setPreviewRendering(previewRendering)
    setPreviewToc(previewToc)
  }, [previewHtml, previewRendering, previewToc, setPreviewHtml, setPreviewRendering, setPreviewToc])

  return (
    <WorkspaceLayout onDocChange={handlePreviewDocChange} />
  )
}
