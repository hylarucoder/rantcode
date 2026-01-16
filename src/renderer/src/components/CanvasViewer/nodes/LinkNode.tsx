import { memo } from 'react'
import { Handle, Position, NodeResizer, type NodeProps } from '@xyflow/react'
import { ExternalLink } from 'lucide-react'
import type { LinkNodeData } from '../types'

function LinkNodeComponent({ data, selected }: NodeProps) {
  const { url, color } = data as LinkNodeData

  // 尝试从 URL 提取域名作为显示文本
  let displayText = url
  try {
    const urlObj = new URL(url)
    displayText = urlObj.hostname
  } catch {
    // 保持原 URL
  }

  return (
    <>
      <NodeResizer
        minWidth={100}
        minHeight={40}
        isVisible={selected}
        lineClassName="!border-primary"
        handleClassName="!w-2 !h-2 !bg-primary !border-primary"
      />
      <div
        className="flex h-full w-full items-center gap-2 overflow-hidden rounded-md border bg-card p-2 text-xs shadow-sm"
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
        <ExternalLink className="h-4 w-4 shrink-0 text-muted-foreground" />
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="truncate text-primary hover:underline"
          title={url}
        >
          {displayText}
        </a>
      </div>
    </>
  )
}

export const LinkNode = memo(LinkNodeComponent)
