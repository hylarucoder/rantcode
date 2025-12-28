import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import type { VaultInfo } from '@/types'
import { WorkspaceLayout } from '@/features/workspace/views/WorkspaceLayout'
import { usePreviewDocument } from '@/features/preview'
import { useVaultUI } from '@/features/workspace/hooks/useVaultUI'
import { useVaults } from '@/app/providers'

interface SessionsViewProps {
  vault: VaultInfo
}

/**
 * SessionsView - 项目工作区视图
 *
 * 注：虽然名字叫 SessionsView，但聊天功能已移至全局对话面板。
 * 这里主要处理文档预览相关的逻辑。
 *
 * TODO: 考虑重命名为 BrowseView 或 WorkspaceView
 */
export default function SessionsView({ vault }: SessionsViewProps) {
  const navigate = useNavigate()
  const { removeVault } = useVaults()

  const vaultId = vault.id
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

  const handleRemoveVault = async () => {
    if (!vault) return
    const ok = window.confirm(
      `确定要从列表中移除 ${vault.name || vault.repoPath} 吗？文件仍保留在磁盘上。`
    )
    if (!ok) return
    await removeVault(vault.id)
    void navigate('/')
  }

  return (
    <WorkspaceLayout
      vault={vault}
      onDocChange={handlePreviewDocChange}
      onRemoveProject={() => void handleRemoveVault()}
    />
  )
}
