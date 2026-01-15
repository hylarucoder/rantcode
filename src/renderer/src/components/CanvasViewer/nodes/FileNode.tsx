import { memo } from 'react'
import { Handle, Position, NodeResizer, type NodeProps } from '@xyflow/react'
import { FileText } from 'lucide-react'
import type { FileNodeData } from '../types'

function FileNodeComponent({ data, selected }: NodeProps) {
  const { file, color } = data as FileNodeData
  const fileName = file.split('/').pop() ?? file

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
        <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
        <span className="truncate" title={file}>
          {fileName}
        </span>
      </div>
    </>
  )
}

export const FileNode = memo(FileNodeComponent)
