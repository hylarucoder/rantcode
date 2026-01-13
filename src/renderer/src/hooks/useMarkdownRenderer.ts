/**
 * useMarkdownRenderer Hook
 *
 * Renders markdown content to HTML with theme-aware styling.
 * Handles loading states and error recovery.
 */

import { useState, useEffect } from 'react'
import { renderMarkdownToHtml, stripFrontmatter } from '@/lib/markdown'
import { useThemeMode } from '@/hooks/useThemeMode'

export interface UseMarkdownRendererOptions {
  /** If true, strip YAML frontmatter before rendering */
  stripFrontmatter?: boolean
  /** Debounce delay in ms (useful for streaming content) */
  debounceMs?: number
}

export interface UseMarkdownRendererResult {
  /** Rendered HTML string, null if not yet rendered or on error */
  html: string | null
  /** Whether markdown is currently being rendered */
  isLoading: boolean
  /** The processed content (with frontmatter stripped if requested) */
  processedContent: string
}

export function useMarkdownRenderer(
  content: string,
  options: UseMarkdownRendererOptions = {}
): UseMarkdownRendererResult {
  const { stripFrontmatter: shouldStripFrontmatter = false, debounceMs = 0 } = options

  const themeMode = useThemeMode()
  const [html, setHtml] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const processedContent = shouldStripFrontmatter ? stripFrontmatter(content) : content

  useEffect(() => {
    if (!processedContent) {
      setHtml(null)
      setIsLoading(false)
      return
    }

    let cancelled = false
    setIsLoading(true)

    const render = () => {
      renderMarkdownToHtml(processedContent, themeMode)
        .then((result) => {
          if (!cancelled) setHtml(result)
        })
        .catch((err: unknown) => {
          console.error('[useMarkdownRenderer] markdown rendering failed:', err)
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

  return { html, isLoading, processedContent }
}
