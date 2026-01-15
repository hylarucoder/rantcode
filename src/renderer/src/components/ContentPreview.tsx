import { forwardRef, type Ref } from 'react'
import { FileDisplayType, getFileDisplayType } from '@shared/utils/fileType'
import { MarkdownContentWithRef } from '@/components/MarkdownContent'
import { CanvasViewer } from '@/components/CanvasViewer'
import { cn } from '@/lib/utils'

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
 * - MARKDOWN → MarkdownContentWithRef
 * - CANVAS → CanvasViewer
 * - IMAGE → img 标签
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

    case FileDisplayType.MARKDOWN:
      return (
        <MarkdownContentWithRef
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
