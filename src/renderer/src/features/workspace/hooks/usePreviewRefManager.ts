import { useRef, useCallback } from 'react'
import type { PreviewTocItem } from '@/features/preview/types'

/**
 * 全局预览 DOM 引用存储
 * 不序列化到 store，避免循环引用
 */
const previewRefs = new Map<string, React.RefObject<HTMLDivElement | null>>()

/**
 * 管理文档预览的 DOM 引用和 TOC 点击行为
 *
 * DOM 引用不放入 Zustand store（会被序列化），使用 Map 存储
 */
export function usePreviewRefManager(projectId: string) {
  const ref = useRef<HTMLDivElement | null>(null)

  // 注册 ref（首次使用时）
  if (!previewRefs.has(projectId)) {
    previewRefs.set(projectId, ref)
  }

  // TOC 点击处理：滚动到对应标题
  const onTocClick = useCallback(
    (index: number) => {
      const currentRef = previewRefs.get(projectId)
      if (!currentRef?.current) return

      const headings = currentRef.current.querySelectorAll(
        'h1, h2, h3'
      ) as NodeListOf<HTMLHeadingElement>

      const target = headings[index]
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    },
    [projectId]
  )

  return {
    previewRef: ref,
    onTocClick
  }
}
