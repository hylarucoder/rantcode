import { useMemo } from 'react'
import { ReactFlow, Background, Controls, MiniMap, type Node, type Edge } from '@xyflow/react'
import '@xyflow/react/dist/style.css'

import { nodeTypes } from './nodes'
import { parseCanvas, transformCanvas } from './transform'

interface CanvasViewerProps {
  /** Canvas JSON 字符串 */
  data: string
  /** 容器类名 */
  className?: string
}

/**
 * Obsidian Canvas 文件查看器
 * 使用 ReactFlow 渲染 .canvas 文件
 */
export function CanvasViewer({ data, className }: CanvasViewerProps) {
  const { nodes, edges } = useMemo((): { nodes: Node[]; edges: Edge[] } => {
    const canvas = parseCanvas(data)
    if (!canvas) {
      return { nodes: [], edges: [] }
    }
    return transformCanvas(canvas)
  }, [data])

  if (nodes.length === 0) {
    return (
      <div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
        无法解析 Canvas 内容
      </div>
    )
  }

  return (
    <div className={className ?? 'h-full w-full'}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        panOnDrag
        zoomOnScroll
        minZoom={0.1}
        maxZoom={2}
      >
        <Background gap={16} size={1} />
        <Controls showInteractive={false} />
        <MiniMap nodeStrokeWidth={3} pannable zoomable className="!bg-background/80" />
      </ReactFlow>
    </div>
  )
}

export default CanvasViewer
