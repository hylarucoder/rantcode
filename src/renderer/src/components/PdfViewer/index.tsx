import { useState, useCallback, useRef, useEffect } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'
import { cn } from '@/lib/utils'

// 使用本地 pdfjs-dist worker
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString()

interface PdfViewerProps {
  /** PDF 文件 URL */
  url: string
  /** 容器类名 */
  className?: string
}

/**
 * PDF 预览组件
 *
 * 使用 react-pdf 渲染 PDF 文档，支持：
 * - 多页渲染
 * - 注释层（链接等）
 * - 文本层（可选择复制）
 * - 自适应容器宽度
 */
export function PdfViewer({ url, className }: PdfViewerProps) {
  const [numPages, setNumPages] = useState<number>(0)
  const [error, setError] = useState<Error | null>(null)
  const [containerWidth, setContainerWidth] = useState<number | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  // 监听容器宽度变化
  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const updateWidth = () => {
      // 减去 padding (p-4 = 16px * 2 = 32px)
      const width = container.clientWidth - 32
      setContainerWidth(width > 0 ? width : null)
    }

    updateWidth()

    const resizeObserver = new ResizeObserver(updateWidth)
    resizeObserver.observe(container)

    return () => resizeObserver.disconnect()
  }, [])

  const onDocumentLoadSuccess = useCallback(({ numPages }: { numPages: number }) => {
    setNumPages(numPages)
    setError(null)
  }, [])

  const onDocumentLoadError = useCallback((err: Error) => {
    setError(err)
    console.error('PDF 加载失败:', err)
  }, [])

  if (error) {
    return (
      <div
        className={cn(
          'flex h-full items-center justify-center text-sm text-muted-foreground',
          className
        )}
      >
        PDF 加载失败: {error.message}
      </div>
    )
  }

  return (
    <div ref={containerRef} className={cn('h-full w-full overflow-auto', className)}>
      <Document
        file={url}
        onLoadSuccess={onDocumentLoadSuccess}
        onLoadError={onDocumentLoadError}
        loading={
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            加载 PDF 中...
          </div>
        }
        className="flex flex-col items-center gap-4 p-4"
      >
        {Array.from({ length: numPages }, (_, index) => (
          <Page
            key={`page_${index + 1}`}
            pageNumber={index + 1}
            width={containerWidth ?? undefined}
            className="shadow-lg"
            loading={
              <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
                加载第 {index + 1} 页...
              </div>
            }
          />
        ))}
      </Document>
    </div>
  )
}

export default PdfViewer
