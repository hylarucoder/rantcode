import { useCallback } from 'react'
import { fetchFile } from '@/features/docs/api/fsApi'
import { FS_BASE_KEYS } from '@shared/constants'
import type { DocMeta } from '@/types'
import PreviewPanel from '@/features/workspace/components/PreviewPanel'
import { useVaultUI } from '@/hooks/useVaultUI'
import { usePreviewRefManager } from '@/hooks/usePreviewRefManager'
import { getFileName } from '@shared/utils/path'
import { useActiveVaultId } from '@/hooks/useActiveVault'

export function RightPanel({
  onDocChange,
  onNavigate
}: {
  onDocChange: (doc: DocMeta | null) => void
  onNavigate?: (path: string) => void
}) {
  const vaultId = useActiveVaultId()

  // 从 store 读取预览状态
  const {
    selectedDocPath: docPath,
    previewContent,
    previewToc,
    previewTocOpen: tocOpen,
    setPreviewTocOpen: onToggleToc,
    setPreviewToc
  } = useVaultUI(vaultId)

  // 使用 ref 管理器获取 ref 和 TOC 点击处理
  const { previewRef, onTocClick } = usePreviewRefManager(vaultId)

  // 处理预览区链接导航
  const handlePreviewNavigate = useCallback(
    async (path: string) => {
      try {
        const file = await fetchFile({ base: FS_BASE_KEYS.RANTNOTE, path })
        const doc: DocMeta = {
          path: file.path,
          content: file.content,
          title: getFileName(file.path)
        }
        onDocChange(doc)
      } catch (err) {
        console.error('Failed to navigate to document:', err)
      }
    },
    [onDocChange]
  )

  // 处理渲染完成后的回调（提取 TOC）
  const handleRendered = useCallback(
    (container: HTMLDivElement) => {
      const headings = Array.from(
        container.querySelectorAll('h1, h2, h3') as NodeListOf<HTMLHeadingElement>
      )
      const items = headings
        .map((el, index) => ({
          text: (el.textContent || '').trim(),
          level: Number(el.tagName.substring(1)) || 2,
          index
        }))
        .filter((item) => item.text.length > 0)
      setPreviewToc(items)
    },
    [setPreviewToc]
  )

  return (
    <>
      <PreviewPanel
        docPath={docPath}
        markdown={previewContent}
        previewRef={previewRef}
        toc={previewToc}
        tocOpen={tocOpen}
        onToggleToc={onToggleToc}
        onTocClick={onTocClick}
        onNavigate={(path) => void (handlePreviewNavigate ?? onNavigate)(path)}
        onRendered={handleRendered}
        vaultId={vaultId}
      />
    </>
  )
}
