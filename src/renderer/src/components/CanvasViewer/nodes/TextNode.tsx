import { memo, useEffect, useState } from 'react'
import { Handle, Position, NodeResizer, type NodeProps } from '@xyflow/react'
import type { TextNodeData } from '../types'
import { renderMarkdown } from '@/lib/markdownRenderer'
import { useThemeMode } from '@/hooks/useThemeMode'

function TextNodeComponent({ data, selected }: NodeProps) {
  const { text, color } = data as TextNodeData
  const themeMode = useThemeMode()
  const [html, setHtml] = useState<string>('')

  useEffect(() => {
    let cancelled = false
    void renderMarkdown(text, themeMode).then((result) => {
      if (!cancelled) setHtml(result)
    })
    return () => {
      cancelled = true
    }
  }, [text, themeMode])

  return (
    <>
      <NodeResizer
        minWidth={100}
        minHeight={50}
        isVisible={selected}
        lineClassName="!border-primary"
        handleClassName="!w-2 !h-2 !bg-primary !border-primary"
      />
      <div
        className="h-full w-full overflow-auto rounded-md border bg-card p-2 text-xs shadow-sm"
        style={{ borderColor: color ?? 'var(--border)' }}
      >
        <Handle type="target" position={Position.Top} id="top" className="!bg-muted-foreground" />
        <Handle type="target" position={Position.Left} id="left" className="!bg-muted-foreground" />
        <Handle
          type="source"
          position={Position.Bottom}
          id="bottom"
          className="!bg-muted-foreground"
        />
        <Handle
          type="source"
          position={Position.Right}
          id="right"
          className="!bg-muted-foreground"
        />
        <div
          className="prose prose-sm dark:prose-invert max-w-none [&_h1]:text-base [&_h2]:text-sm [&_p]:text-xs"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </div>
    </>
  )
}

export const TextNode = memo(TextNodeComponent)
