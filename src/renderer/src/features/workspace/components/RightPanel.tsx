import { useCallback } from 'react'
import { fetchFile } from '@/features/spec/api/fs'
import { FS_BASE_KEYS } from '@shared/constants'
import type { SpecDocMeta } from '@/types'
import PreviewPanel from '@/features/workspace/components/PreviewPanel'
import { useProjectUI } from '@/features/workspace/hooks/useProjectUI'
import { usePreviewRefManager } from '@/features/workspace/hooks/usePreviewRefManager'

export function RightPanel({
  projectId,
  onDocChange,
  onNavigate
}: {
  projectId: string
  onDocChange: (doc: SpecDocMeta | null) => void
  onNavigate?: (path: string) => void
}) {
  // 从 store 读取预览状态
  const {
    selectedDocPath: docPath,
    previewHtml,
    previewRendering,
    previewToc,
    previewTocOpen: tocOpen,
    setPreviewTocOpen: onToggleToc
  } = useProjectUI(projectId)

  // 使用 ref 管理器获取 ref 和 TOC 点击处理
  const { previewRef, onTocClick } = usePreviewRefManager(projectId)

  // 处理预览区链接导航
  const handlePreviewNavigate = useCallback(
    async (path: string) => {
      try {
        const file = await fetchFile({ base: FS_BASE_KEYS.RANTNOTE, path, projectId })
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
    [projectId, onDocChange]
  )

  return (
    <>
      <PreviewPanel
        docPath={docPath}
        html={previewHtml}
        rendering={previewRendering}
        previewRef={previewRef}
        toc={previewToc}
        tocOpen={tocOpen}
        onToggleToc={onToggleToc}
        onTocClick={onTocClick}
        onNavigate={(path) => void (handlePreviewNavigate ?? onNavigate)(path)}
      />
    </>
  )
}
