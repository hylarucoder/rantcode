import { useEffect, useRef, useState, forwardRef } from 'react'
import { Loader2 } from 'lucide-react'
import type { ThemeMode } from '@/types/theme'
import { useThemeMode } from '@/hooks/useThemeMode'
import { renderMarkdownToHtml, stripFrontmatter } from '@/lib/markdown'
import { renderMermaidIn } from '@/lib/mermaidRuntime'
import { cn } from '@/lib/utils'

export interface MarkdownContentProps {
  /** 原始 markdown 内容 */
  markdown: string
  /** 是否去除 frontmatter（默认 true） */
  stripFrontmatter?: boolean
  /** 自定义样式类名 */
  className?: string
  /** 点击事件处理 */
  onLinkClick?: (e: React.MouseEvent<HTMLDivElement>) => void
  /** 主题模式，默认自动从上下文获取 */
  themeMode?: ThemeMode
  /** 是否使用 flex 友好的样式（适用于 flex 容器中的 markdown） */
  flexMode?: boolean
  /** 渲染完成回调（用于 TOC 提取、图片重写等） */
  onRendered?: (container: HTMLDivElement) => void
  /** 强制触发重新渲染的 key（用于内容不变但上下文变化） */
  renderKey?: string
  /** Debounce 延迟（用于流式内容） */
  debounceMs?: number
}

/**
 * 内部渲染逻辑 hook
 */
function useMarkdownRender(
  markdown: string,
  themeMode: ThemeMode,
  shouldStripFrontmatter: boolean,
  debounceMs: number
): { html: string | null; isLoading: boolean } {
  const [html, setHtml] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const processedContent = shouldStripFrontmatter ? stripFrontmatter(markdown) : markdown

  useEffect(() => {
    if (!processedContent) {
      setHtml(null)
      setIsLoading(false)
      return
    }

    let cancelled = false
    setIsLoading(true)

    const render = (): void => {
      renderMarkdownToHtml(processedContent, themeMode)
        .then((result) => {
          if (!cancelled) setHtml(result)
        })
        .catch((err: unknown) => {
          console.error('[MarkdownContent] rendering failed:', err)
          if (!cancelled) setHtml(null)
        })
        .finally(() => {
          if (!cancelled) setIsLoading(false)
        })
    }

    if (debounceMs > 0) {
      const timerId = setTimeout(render, debounceMs)
      return () => {
        cancelled = true
        clearTimeout(timerId)
      }
    } else {
      render()
      return () => {
        cancelled = true
      }
    }
  }, [processedContent, themeMode, debounceMs])

  return { html, isLoading }
}

/**
 * DOM 更新 + mermaid 渲染 hook
 */
function useMarkdownHydration(
  containerRef: React.RefObject<HTMLDivElement | null>,
  html: string | null,
  themeMode: ThemeMode,
  onRendered?: (container: HTMLDivElement) => void,
  renderKey = ''
): void {
  const renderedRef = useRef<{ html: string; theme: ThemeMode; key: string } | null>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container || !html) return

    const current = renderedRef.current
    if (current?.html === html && current?.theme === themeMode && current?.key === renderKey) {
      return
    }

    container.innerHTML = html
    renderedRef.current = { html, theme: themeMode, key: renderKey }

    const frameId = requestAnimationFrame(() => {
      onRendered?.(container)
      void renderMermaidIn(container, themeMode).catch((err: unknown) => {
        console.warn('[MarkdownContent] mermaid rendering failed:', err)
      })
    })
    return () => cancelAnimationFrame(frameId)
  }, [html, themeMode, containerRef, onRendered, renderKey])
}

/** 处理键盘激活事件 */
function handleKeyActivation(event: React.KeyboardEvent<HTMLDivElement>): void {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    event.currentTarget.click()
  }
}

/** Loading 占位组件 */
function LoadingPlaceholder({ className }: { className?: string }): React.JSX.Element {
  return (
    <div className={cn('flex items-center justify-center py-8', className)}>
      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
    </div>
  )
}

/**
 * 统一的 Markdown 渲染组件
 *
 * 接收原始 markdown 内容，内部负责：
 * - markdown → HTML 渲染
 * - 主题感知
 * - loading 状态展示
 * - mermaid 图表渲染
 */
export function MarkdownContent({
  markdown,
  stripFrontmatter: shouldStripFrontmatter = true,
  className,
  onLinkClick,
  themeMode: themeModeProp,
  flexMode = false,
  onRendered,
  renderKey,
  debounceMs = 0
}: MarkdownContentProps): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const themeModeFromHook = useThemeMode()
  const themeMode = themeModeProp ?? themeModeFromHook

  const { html, isLoading } = useMarkdownRender(
    markdown,
    themeMode,
    shouldStripFrontmatter,
    debounceMs
  )
  useMarkdownHydration(containerRef, html, themeMode, onRendered, renderKey)

  if (isLoading) {
    return <LoadingPlaceholder className={className} />
  }

  return (
    <div
      ref={containerRef}
      role="presentation"
      tabIndex={0}
      className={cn(flexMode ? 'markdown-body-flex' : 'markdown-body', className)}
      onClick={onLinkClick}
      onKeyDown={handleKeyActivation}
    />
  )
}

/**
 * 使用外部 ref 的 Markdown 渲染组件
 * 适用于需要将容器 ref 暴露给父组件的场景（如滚动控制、TOC 提取）
 */
export const MarkdownContentWithRef = forwardRef<HTMLDivElement, MarkdownContentProps>(
  function MarkdownContentWithRef(
    {
      markdown,
      stripFrontmatter: shouldStripFrontmatter = true,
      className,
      onLinkClick,
      themeMode: themeModeProp,
      flexMode = false,
      onRendered,
      renderKey,
      debounceMs = 0
    },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null)
    const themeModeFromHook = useThemeMode()
    const themeMode = themeModeProp ?? themeModeFromHook

    const { html, isLoading } = useMarkdownRender(
      markdown,
      themeMode,
      shouldStripFrontmatter,
      debounceMs
    )
    useMarkdownHydration(containerRef, html, themeMode, onRendered, renderKey)

    if (isLoading) {
      return <LoadingPlaceholder className={className} />
    }

    return (
      <div
        ref={(el) => {
          containerRef.current = el
          if (typeof ref === 'function') ref(el)
          else if (ref) ref.current = el
        }}
        role="presentation"
        tabIndex={0}
        className={cn(flexMode ? 'markdown-body-flex' : 'markdown-body', className)}
        onClick={onLinkClick}
        onKeyDown={handleKeyActivation}
      />
    )
  }
)
