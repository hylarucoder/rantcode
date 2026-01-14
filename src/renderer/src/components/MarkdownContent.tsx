import { useEffect, useRef } from 'react'
import type { ThemeMode } from '@/types/theme'
import { useThemeMode } from '@/hooks/useThemeMode'
import { renderMermaidIn } from '@/lib/mermaidRuntime'
import { cn } from '@/lib/utils'

export interface MarkdownContentProps {
  /** 渲染后的 HTML 字符串 */
  html: string
  /** 自定义样式类名 */
  className?: string
  /** 点击事件处理 */
  onLinkClick?: (e: React.MouseEvent<HTMLDivElement>) => void
  /** 主题模式，默认自动从上下文获取 */
  themeMode?: ThemeMode
  /** 是否使用 flex 友好的样式（适用于 flex 容器中的 markdown） */
  flexMode?: boolean
  /** 渲染后的 DOM 处理（例如重写图片地址） */
  onAfterRender?: (container: HTMLDivElement) => void
  /** 强制触发重新渲染的 key（用于内容不变但上下文变化） */
  renderKey?: string
}

/**
 * 统一的 Markdown 渲染组件
 *
 * 特性：
 * - 使用 innerHTML 而非 dangerouslySetInnerHTML，手动控制渲染时机
 * - 通过 ref 缓存避免重复渲染覆盖 mermaid SVG
 requestAnimationFrame 确保 * - 使用 mermaid 在 DOM 渲染后执行
 * - 支持外部传入 ref（用于需要共享容器引用的场景）
 */
export function MarkdownContent({
  html,
  className,
  onLinkClick,
  themeMode: themeModeProp,
  flexMode = false,
  onAfterRender,
  renderKey
}: MarkdownContentProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  // 用 ref 跟踪已渲染的 html 和 theme，避免 StrictMode 双重运行导致的覆盖问题
  const renderedRef = useRef<{ html: string; theme: ThemeMode; key: string } | null>(null)
  // Hook 必须无条件调用，然后用条件选择值
  const themeModeFromHook = useThemeMode()
  const themeMode = themeModeProp ?? themeModeFromHook
  const resolvedKey = renderKey ?? ''

  useEffect(() => {
    if (!containerRef.current) return
    const container = containerRef.current

    // 如果内容和主题都没变，跳过 DOM 更新以保留已渲染的 mermaid SVG
    if (
      renderedRef.current?.html === html &&
      renderedRef.current?.theme === themeMode &&
      renderedRef.current?.key === resolvedKey
    ) {
      return
    }

    // 更新 DOM
    container.innerHTML = html
    renderedRef.current = { html, theme: themeMode, key: resolvedKey }
    onAfterRender?.(container)

    // 等待下一帧，确保 DOM 已完全渲染后再调用 mermaid
    const frameId = requestAnimationFrame(() => {
      void renderMermaidIn(container, themeMode).catch((err: unknown) => {
        // renderMermaidIn 内部已处理并显示错误，这里仅记录到控制台
        console.warn('[MarkdownContent] mermaid rendering failed:', err)
      })
    })
    return () => cancelAnimationFrame(frameId)
  }, [html, themeMode, onAfterRender, resolvedKey])

  return (
    <div
      ref={containerRef}
      role="presentation"
      tabIndex={0}
      className={cn(flexMode ? 'markdown-body-flex' : 'markdown-body', className)}
      onClick={onLinkClick}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          event.currentTarget.click()
        }
      }}
    />
  )
}

export interface MarkdownContentWithRefProps extends Omit<MarkdownContentProps, 'html'> {
  /** 渲染后的 HTML 字符串 */
  html: string
  /** 外部传入的容器 ref */
  containerRef: React.RefObject<HTMLDivElement | null>
}

/**
 * 使用外部 ref 的 Markdown 渲染组件
 * 适用于需要将容器 ref 暴露给父组件的场景（如滚动控制）
 */
export function MarkdownContentWithRef({
  html,
  className,
  onLinkClick,
  containerRef,
  themeMode: themeModeProp,
  onAfterRender,
  renderKey
}: MarkdownContentWithRefProps) {
  const renderedRef = useRef<{ html: string; theme: ThemeMode; key: string } | null>(null)
  // Hook 必须无条件调用，然后用条件选择值
  const themeModeFromHook = useThemeMode()
  const themeMode = themeModeProp ?? themeModeFromHook
  const resolvedKey = renderKey ?? ''

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    // 如果内容和主题都没变，跳过 DOM 更新以保留已渲染的 mermaid SVG
    if (
      renderedRef.current?.html === html &&
      renderedRef.current?.theme === themeMode &&
      renderedRef.current?.key === resolvedKey
    ) {
      return
    }

    // 更新 DOM
    container.innerHTML = html
    renderedRef.current = { html, theme: themeMode, key: resolvedKey }
    onAfterRender?.(container)

    // 等待下一帧，确保 DOM 已完全渲染后再调用 mermaid
    const frameId = requestAnimationFrame(() => {
      void renderMermaidIn(container, themeMode).catch((err: unknown) => {
        // renderMermaidIn 内部已处理并显示错误，这里仅记录到控制台
        console.warn('[MarkdownContentWithRef] mermaid rendering failed:', err)
      })
    })
    return () => cancelAnimationFrame(frameId)
  }, [html, themeMode, containerRef, onAfterRender, resolvedKey])

  return (
    <div
      ref={containerRef}
      role="presentation"
      tabIndex={0}
      className={cn('markdown-body', className)}
      onClick={onLinkClick}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          event.currentTarget.click()
        }
      }}
    />
  )
}
