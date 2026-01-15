import { memo } from 'react'
import { Handle, Position, NodeResizer, type NodeProps } from '@xyflow/react'
import type { TextNodeData } from '../types'
import { MarkdownReactContent } from '@/components/MarkdownReactContent'

function TextNodeComponent({ data, selected }: NodeProps) {
  const { text, color } = data as TextNodeData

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
        <MarkdownReactContent
          markdown={text}
          stripFrontmatter={false}
          className="prose prose-sm dark:prose-invert max-w-none [&_h1]:text-base [&_h2]:text-sm [&_p]:text-xs"
        />
      </div>
    </>
  )
}

export const TextNode = memo(TextNodeComponent)
