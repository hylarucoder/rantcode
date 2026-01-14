import { useEffect } from 'react'
import { WorkspaceLayout } from '@/features/workspace/views/WorkspaceLayout'
import { usePreviewDocument } from '@/features/preview'
import { useVaultUI } from '@/hooks/useVaultUI'
import { useVault } from '@/app/providers'

/**
 * BrowseView - 文档浏览视图
 *
 * 项目工作区的主视图，处理文档预览相关的逻辑。
 * 聊天功能已移至全局对话面板。
 */
export default function BrowseView() {
  const { vaultId } = useVault()

  const { setSelectedDocPath, setPreviewContent, setPreviewToc } = useVaultUI(vaultId)

  const {
    content: previewContent,
    toc: previewToc,
    onDocChange: handlePreviewDocChange
  } = usePreviewDocument({
    onDocPathChange: (path) => setSelectedDocPath(path)
  })

  // 同步预览状态到 store（让其他组件可以访问）
  useEffect(() => {
    setPreviewContent(previewContent)
    setPreviewToc(previewToc)
  }, [previewContent, previewToc, setPreviewContent, setPreviewToc])

  return <WorkspaceLayout onDocChange={handlePreviewDocChange} />
}
