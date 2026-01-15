/**
 * React-based Markdown content component (no innerHTML)
 *
 * Uses rehype-react to convert markdown directly to React elements.
 */

import { useEffect, useRef, useState, forwardRef, type ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import type { ThemeMode } from '@/types/theme'
import { useThemeMode } from '@/hooks/useThemeMode'
import { renderMarkdownToReact } from '@/lib/markdownToReact'
import { renderMermaidIn } from '@/lib/mermaidRuntime'
import { stripFrontmatter } from '@/lib/markdown'
import { cn } from '@/lib/utils'

export interface MarkdownReactContentProps {
  /** Raw markdown content */
  markdown: string
  /** Strip frontmatter (default true) */
  stripFrontmatter?: boolean
  /** Custom class name */
  className?: string
  /** Link click handler */
  onLinkClick?: (e: React.MouseEvent<HTMLDivElement>) => void
  /** Theme mode */
  themeMode?: ThemeMode
  /** Flex-friendly styles */
  flexMode?: boolean
  /** Render complete callback */
  onRendered?: (container: HTMLDivElement) => void
  /** Force re-render key */
  renderKey?: string
  /** Debounce delay for streaming content */
  debounceMs?: number
}

/**
 * Hook for rendering markdown to React elements
 */
function useMarkdownReactRender(
  markdown: string,
  themeMode: ThemeMode,
  shouldStripFrontmatter: boolean,
  debounceMs: number
): { content: ReactNode | null; isLoading: boolean } {
  const [content, setContent] = useState<ReactNode | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const processedContent = shouldStripFrontmatter ? stripFrontmatter(markdown) : markdown

  useEffect(() => {
    if (!processedContent) {
      setContent(null)
      setIsLoading(false)
      return
    }

    let cancelled = false
    setIsLoading(true)

    const render = (): void => {
      renderMarkdownToReact(processedContent, themeMode)
        .then((result) => {
          if (!cancelled) setContent(result)
        })
        .catch((err: unknown) => {
          console.error('[MarkdownReactContent] rendering failed:', err)
          if (!cancelled) setContent(null)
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

  return { content, isLoading }
}

/**
 * Hook for mermaid rendering after React mount
 */
function useMermaidHydration(
  containerRef: React.RefObject<HTMLDivElement | null>,
  content: ReactNode | null,
  themeMode: ThemeMode,
  onRendered?: (container: HTMLDivElement) => void,
  renderKey = ''
): void {
  const renderedRef = useRef<{ content: ReactNode; theme: ThemeMode; key: string } | null>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container || !content) return

    const current = renderedRef.current
    if (
      current?.content === content &&
      current?.theme === themeMode &&
      current?.key === renderKey
    ) {
      return
    }

    renderedRef.current = { content, theme: themeMode, key: renderKey }

    const frameId = requestAnimationFrame(() => {
      onRendered?.(container)
      void renderMermaidIn(container, themeMode).catch((err: unknown) => {
        console.warn('[MarkdownReactContent] mermaid rendering failed:', err)
      })
    })
    return () => cancelAnimationFrame(frameId)
  }, [content, themeMode, containerRef, onRendered, renderKey])
}

function handleKeyActivation(event: React.KeyboardEvent<HTMLDivElement>): void {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    event.currentTarget.click()
  }
}

function LoadingPlaceholder({ className }: { className?: string }): React.JSX.Element {
  return (
    <div className={cn('flex items-center justify-center py-8', className)}>
      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
    </div>
  )
}

/**
 * Markdown renderer using React elements (no innerHTML)
 */
export function MarkdownReactContent({
  markdown,
  stripFrontmatter: shouldStripFrontmatter = true,
  className,
  onLinkClick,
  themeMode: themeModeProp,
  flexMode = false,
  onRendered,
  renderKey,
  debounceMs = 0
}: MarkdownReactContentProps): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const themeModeFromHook = useThemeMode()
  const themeMode = themeModeProp ?? themeModeFromHook

  const { content, isLoading } = useMarkdownReactRender(
    markdown,
    themeMode,
    shouldStripFrontmatter,
    debounceMs
  )
  useMermaidHydration(containerRef, content, themeMode, onRendered, renderKey)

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
    >
      {content}
    </div>
  )
}

/**
 * MarkdownReactContent with external ref
 */
export const MarkdownReactContentWithRef = forwardRef<HTMLDivElement, MarkdownReactContentProps>(
  function MarkdownReactContentWithRef(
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

    const { content, isLoading } = useMarkdownReactRender(
      markdown,
      themeMode,
      shouldStripFrontmatter,
      debounceMs
    )
    useMermaidHydration(containerRef, content, themeMode, onRendered, renderKey)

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
      >
        {content}
      </div>
    )
  }
)
