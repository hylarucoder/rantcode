import type { ThemeMode } from '@/types/theme'
import { preloadReactRenderers } from './markdownToReact'

let preloadPromise: Promise<void> | null = null

export function ensureMarkdownPipelinePreloaded(modes?: ThemeMode[]): Promise<void> {
  if (!preloadPromise) {
    const targetModes = modes && modes.length > 0 ? modes : undefined
    preloadPromise = preloadReactRenderers(targetModes)
  }
  return preloadPromise
}

/**
 * Remove frontmatter (YAML header) from Markdown content
 */
export function stripFrontmatter(content?: string): string {
  if (!content) return ''
  const lines = content.split(/\r?\n/)
  if (lines[0]?.trim() === '---') {
    for (let i = 1; i < lines.length; i += 1) {
      if (lines[i]?.trim() === '---') {
        return lines.slice(i + 1).join('\n')
      }
    }
  }
  return content
}
