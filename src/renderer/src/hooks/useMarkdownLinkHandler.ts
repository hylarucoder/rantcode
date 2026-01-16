import { useCallback } from 'react'
import { resolveRelativePath } from '@shared/utils/path'
import { isRelativeDocLink } from '@shared/utils/fileType'

export interface UseMarkdownLinkHandlerOptions {
  /** 当前文档路径，用于解析相对链接 */
  currentDocPath?: string | null
  /** 导航到其他文档的回调 */
  onNavigate?: (path: string) => void
  /** 锚点点击回调（可选，默认滚动到对应元素） */
  onAnchorClick?: (id: string) => void
}

/**
 * Markdown 内容链接点击处理 Hook
 *
 * 统一处理 Markdown 渲染后内容中的链接点击：
 * - 锚点链接 (#xxx) → 页内滚动
 * - 相对文档链接 (./doc.md, ../guide.canvas) → 调用 onNavigate
 * - 外部链接 (http/https) → 新窗口打开
 *
 * @example
 * const handleLinkClick = useMarkdownLinkHandler({
 *   currentDocPath: 'docs/guide/intro.md',
 *   onNavigate: (path) => loadDocument(path)
 * })
 *
 * <div onClick={handleLinkClick}>
 *   <MarkdownContent ... />
 * </div>
 */
export function useMarkdownLinkHandler({
  currentDocPath,
  onNavigate,
  onAnchorClick
}: UseMarkdownLinkHandlerOptions) {
  return useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement
      const anchor = target.closest('a')
      if (!anchor) return

      const href = anchor.getAttribute('href')
      if (!href) return

      // 1. 处理锚点链接（页内跳转）
      if (href.startsWith('#')) {
        e.preventDefault()
        const id = href.slice(1)
        if (onAnchorClick) {
          onAnchorClick(id)
        } else {
          const el = document.getElementById(id)
          el?.scrollIntoView({ behavior: 'smooth' })
        }
        return
      }

      // 2. 处理相对文档链接
      if (isRelativeDocLink(href)) {
        e.preventDefault()
        if (!currentDocPath || !onNavigate) return

        const resolvedPath = resolveRelativePath(currentDocPath, href)
        onNavigate(resolvedPath)
        return
      }

      // 3. 外部链接在新窗口打开
      if (href.startsWith('http://') || href.startsWith('https://')) {
        e.preventDefault()
        window.open(href, '_blank', 'noopener,noreferrer')
      }
    },
    [currentDocPath, onNavigate, onAnchorClick]
  )
}
