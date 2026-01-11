import { useCallback } from 'react'
import { ListTree } from 'lucide-react'
import { cn } from '@/lib/utils'
import { MarkdownContentWithRef } from '@/components/MarkdownContent'
import { resolveRelativePath } from '@/features/workspace/utils/pathResolver'
import type { FsBase } from '@shared/constants'
import { FS_BASE_KEYS } from '@shared/constants'
import { rewriteDocImageSources } from '@/features/docs/utils/docAssets'
import type { PreviewTocItem } from '@/features/preview'

export default function PreviewPanel({
  docPath,
  html,
  rendering,
  previewRef,
  toc,
  tocOpen,
  onToggleToc,
  onTocClick,
  onNavigate,
  vaultId,
  base
}: {
  docPath?: string | null
  html?: string | null
  rendering?: boolean
  previewRef: React.RefObject<HTMLDivElement | null>
  toc: PreviewTocItem[]
  tocOpen: boolean
  onToggleToc: (next: boolean) => void
  onTocClick: (index: number) => void
  /** 导航到其他文档的回调，传入解析后的路径 */
  onNavigate?: (path: string) => void
  vaultId?: string
  base?: FsBase
}) {
  const resolvedBase = base ?? FS_BASE_KEYS.VAULT_ROOT
  const handleAfterRender = useCallback(
    (container: HTMLDivElement) => {
      rewriteDocImageSources(container, { docPath, vaultId, base: resolvedBase })
    },
    [docPath, vaultId, resolvedBase]
  )

  // 处理链接点击
  const handleLinkClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement
      const anchor = target.closest('a')
      if (!anchor) return

      const href = anchor.getAttribute('href')
      if (!href) return

      // 处理锚点链接（页内跳转）
      if (href.startsWith('#')) {
        e.preventDefault()
        const id = href.slice(1)
        const el = document.getElementById(id)
        el?.scrollIntoView({ behavior: 'smooth' })
        return
      }

      // 处理相对路径的 .md 文件链接
      if (href.endsWith('.md') && !href.startsWith('http://') && !href.startsWith('https://')) {
        e.preventDefault()
        if (!docPath || !onNavigate) return

        const resolvedPath = resolveRelativePath(docPath, href)
        onNavigate(resolvedPath)
        return
      }

      // 外部链接在新窗口打开
      if (href.startsWith('http://') || href.startsWith('https://')) {
        e.preventDefault()
        window.open(href, '_blank', 'noopener,noreferrer')
      }
    },
    [docPath, onNavigate]
  )

  return (
    <>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onToggleToc(!tocOpen)}
          disabled={toc.length === 0}
          className="ml-auto inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-accent/40 disabled:opacity-60"
        >
          <ListTree className="h-3.5 w-3.5" />
          <span className="sr-only">Toggle table of contents</span>
        </button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
        {!docPath && (
          <span className="text-xs text-muted-foreground">请选择左侧文件查看内容。</span>
        )}
        {docPath && html && (
          <>
            <span className="break-all rounded bg-card px-1.5 py-0.5 font-mono text-xs">
              {docPath}
            </span>
            <div className="flex-1 min-h-0 overflow-y-auto pr-1">
              {rendering && <p className="text-xs text-muted-foreground">Rendering preview…</p>}
              {!rendering && (
                <MarkdownContentWithRef
                  html={html}
                  containerRef={previewRef}
                  onLinkClick={handleLinkClick}
                  onAfterRender={handleAfterRender}
                  renderKey={docPath ?? ''}
                  className="[&_a]:text-primary [&_a]:underline [&_a:hover]:text-primary/80"
                />
              )}
            </div>
          </>
        )}
      </div>
      {tocOpen && toc.length > 0 && (
        <div className="absolute right-3 top-9 z-20 max-h-64 min-w-[180px] max-w-[260px] overflow-y-auto rounded-md border border-border/70 bg-popover px-2 py-2 text-[11px] text-popover-foreground shadow-md">
          <div className="mb-1 font-semibold text-muted-foreground">目录</div>
          <div className="flex flex-col gap-0.5">
            {toc.map((item) => (
              <button
                key={`${item.level}-${item.index}-${item.text}`}
                type="button"
                onClick={() => onTocClick(item.index)}
                className={cn(
                  'w-full rounded px-1.5 py-0.5 text-left hover:bg-accent/30',
                  item.level === 1 ? 'font-semibold' : item.level === 3 ? 'opacity-75' : '',
                  item.level === 2 ? 'pl-3' : item.level === 3 ? 'pl-5' : ''
                )}
              >
                {item.text}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
