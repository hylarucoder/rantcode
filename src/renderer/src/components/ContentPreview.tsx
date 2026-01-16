import { forwardRef, lazy, Suspense, type Ref } from 'react'
import { FileDisplayType, getFileDisplayType } from '@shared/utils/fileType'
import { MarkdownReactContentWithRef } from '@/components/MarkdownReactContent'
import { CanvasViewer } from '@/components/CanvasViewer'
import { cn } from '@/lib/utils'

// 动态加载 ExcalidrawViewer（组件较大，约 1-2MB）
const ExcalidrawViewer = lazy(() => import('@/components/ExcalidrawViewer'))

// 动态加载 PdfViewer（依赖 pdfjs-dist，约 1MB）
const PdfViewer = lazy(() => import('@/components/PdfViewer'))

export interface ContentPreviewProps {
  /** 文件路径 */
  path: string
  /** 文件内容（文本或图片 URL） */
  content: string
  /** 文件显示类型（可选，不传则根据路径自动检测） */
  displayType?: FileDisplayType
  /** 链接点击回调 */
  onLinkClick?: (e: React.MouseEvent<HTMLDivElement>) => void
  /** 渲染完成回调（用于 TOC 提取、图片重写等） */
  onRendered?: (container: HTMLDivElement) => void
  /** 容器类名 */
  className?: string
  /** Canvas 编辑模式 */
  canvasEditable?: boolean
  /** Canvas 内容变更回调 */
  onCanvasContentChange?: (content: string) => void
  /** Canvas dirty 状态变更回调 */
  onCanvasDirtyChange?: (dirty: boolean) => void
}

/**
 * 统一内容预览组件
 *
 * 根据文件类型自动选择渲染方式：
 * - MARKDOWN → MarkdownReactContentWithRef
 * - CANVAS → CanvasViewer
 * - EXCALIDRAW → ExcalidrawViewer
 * - IMAGE → img 标签
 * - VIDEO → video 标签
 * - AUDIO → audio 标签
 * - PDF → iframe 标签
 * - TEXT → 纯文本预览（pre 标签）
 * - UNSUPPORTED → 提示信息
 */
export const ContentPreview = forwardRef(function ContentPreview(
  {
    path,
    content,
    displayType,
    onLinkClick,
    onRendered,
    className,
    canvasEditable,
    onCanvasContentChange,
    onCanvasDirtyChange
  }: ContentPreviewProps,
  ref: Ref<HTMLDivElement>
) {
  const type = displayType ?? getFileDisplayType(path)

  switch (type) {
    case FileDisplayType.IMAGE:
      return (
        <div className={cn('flex h-full items-center justify-center p-4', className)}>
          <img src={content} alt={path} className="max-h-full max-w-full object-contain" />
        </div>
      )

    case FileDisplayType.VIDEO:
      return (
        <div className={cn('flex h-full items-center justify-center p-4', className)}>
          <video src={content} controls className="max-h-full max-w-full" />
        </div>
      )

    case FileDisplayType.AUDIO:
      return (
        <div className={cn('flex h-full items-center justify-center p-4', className)}>
          <audio src={content} controls className="w-full max-w-md" />
        </div>
      )

    case FileDisplayType.CANVAS:
      return (
        <CanvasViewer
          data={content}
          className={cn('h-full w-full', className)}
          editable={canvasEditable}
          onContentChange={onCanvasContentChange}
          onDirtyChange={onCanvasDirtyChange}
        />
      )

    case FileDisplayType.EXCALIDRAW:
      return (
        <Suspense
          fallback={
            <div
              className={cn(
                'flex h-full w-full items-center justify-center text-sm text-muted-foreground',
                className
              )}
            >
              加载 Excalidraw...
            </div>
          }
        >
          <ExcalidrawViewer
            data={content}
            className={cn('h-full w-full', className)}
            editable={canvasEditable}
            onContentChange={onCanvasContentChange}
            onDirtyChange={onCanvasDirtyChange}
          />
        </Suspense>
      )

    case FileDisplayType.MARKDOWN:
      return (
        <MarkdownReactContentWithRef
          ref={ref}
          markdown={content}
          onLinkClick={onLinkClick}
          onRendered={onRendered}
          renderKey={path}
          className={cn(
            '[&_a]:text-primary [&_a]:underline [&_a:hover]:text-primary/80',
            className
          )}
        />
      )

    case FileDisplayType.PDF:
      return (
        <Suspense
          fallback={
            <div
              className={cn(
                'flex h-full w-full items-center justify-center text-sm text-muted-foreground',
                className
              )}
            >
              加载 PDF...
            </div>
          }
        >
          <PdfViewer url={content} className={cn('h-full w-full', className)} />
        </Suspense>
      )

    case FileDisplayType.TEXT:
      return (
        <div className={cn('h-full w-full overflow-auto p-4', className)}>
          <pre className="whitespace-pre-wrap break-words font-mono text-sm">{content}</pre>
        </div>
      )

    case FileDisplayType.UNSUPPORTED:
    default:
      return (
        <div
          className={cn(
            'flex h-full items-center justify-center text-sm text-muted-foreground',
            className
          )}
        >
          不支持预览此文件类型
        </div>
      )
  }
})

export default ContentPreview
