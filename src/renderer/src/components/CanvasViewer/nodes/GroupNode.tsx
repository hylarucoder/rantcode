import { memo } from 'react'
import { Handle, Position, NodeResizer, type NodeProps } from '@xyflow/react'
import type { GroupNodeData } from '../types'

function GroupNodeComponent({ data, selected }: NodeProps) {
  const { label, color } = data as GroupNodeData

  return (
    <>
      <NodeResizer
        minWidth={150}
        minHeight={100}
        isVisible={selected}
        lineClassName="!border-primary"
        handleClassName="!w-2 !h-2 !bg-primary !border-primary"
      />
      <div
        className="flex h-full w-full flex-col rounded-lg border-2 border-dashed bg-muted/30"
        style={{ borderColor: color ?? 'var(--border)' }}
      >
        <Handle type="target" position={Position.Top} id="top" className="!bg-transparent" />
        <Handle type="target" position={Position.Left} id="left" className="!bg-transparent" />
        <Handle type="source" position={Position.Bottom} id="bottom" className="!bg-transparent" />
        <Handle type="source" position={Position.Right} id="right" className="!bg-transparent" />
        {label && (
          <div
            className="absolute -top-5 left-2 rounded px-1.5 py-0.5 text-xs font-medium"
            style={{ backgroundColor: color ?? 'var(--muted)', color: color ? '#fff' : undefined }}
          >
            {label}
          </div>
        )}
      </div>
    </>
  )
}

export const GroupNode = memo(GroupNodeComponent)
