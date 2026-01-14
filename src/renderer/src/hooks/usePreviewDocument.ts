import { useCallback, useRef, useState } from 'react'

import type { DocMeta } from '@/types'

import type { PreviewTocItem } from '@/features/preview/types'

interface UsePreviewDocumentOptions {
  onDocPathChange?: (path: string | null) => void
}

type SetDocInput = DocMeta | null | ((prev: DocMeta | null) => DocMeta | null)
type SetDocOptions = { notifyPath?: boolean }

export function usePreviewDocument(options?: UsePreviewDocumentOptions) {
  const { onDocPathChange } = options ?? {}
  const [doc, setDoc] = useState<DocMeta | null>(null)
  const [toc, setToc] = useState<PreviewTocItem[]>([])
  const previewRef = useRef<HTMLDivElement | null>(null)

  const setDocValue = useCallback(
    (next: SetDocInput, opts?: SetDocOptions) => {
      const resolvedValue = typeof next === 'function' ? next(doc) : next
      const resolved = resolvedValue ?? null
      const shouldNotify = opts?.notifyPath ?? true

      if (shouldNotify) {
        const prevPath = doc?.path ?? null
        const nextPath = resolved?.path ?? null
        if (prevPath !== nextPath) {
          onDocPathChange?.(nextPath)
        }
      }

      setDoc(resolved)

      if (!resolved?.content) {
        setToc([])
      }
    },
    [doc, onDocPathChange]
  )

  const handleDocChange = useCallback(
    (next: DocMeta | null) => {
      setDocValue(next, { notifyPath: true })
    },
    [setDocValue]
  )

  /**
   * 容器渲染完成后调用，用于提取 TOC
   * 由 MarkdownContent 的 onRendered 回调触发
   */
  const handleContainerRendered = useCallback((container: HTMLDivElement) => {
    const headings = Array.from(
      container.querySelectorAll('h1, h2, h3') as NodeListOf<HTMLHeadingElement>
    )
    const items: PreviewTocItem[] = headings
      .map((el, index) => ({
        text: (el.textContent || '').trim(),
        level: Number(el.tagName.substring(1)) || 2,
        index
      }))
      .filter((item) => item.text.length > 0)
    setToc(items)
  }, [])

  const handleTocClick = useCallback((index: number) => {
    if (!previewRef.current) return
    const headings = previewRef.current.querySelectorAll(
      'h1, h2, h3'
    ) as NodeListOf<HTMLHeadingElement>
    const target = headings[index]
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  return {
    doc,
    /** 原始 markdown 内容 */
    content: doc?.content ?? null,
    toc: doc?.content ? toc : [],
    previewRef,
    onDocChange: handleDocChange,
    setDoc: setDocValue,
    onTocClick: handleTocClick,
    /** 容器渲染完成后调用，用于提取 TOC */
    onContainerRendered: handleContainerRendered
  }
}
