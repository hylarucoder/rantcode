import { useCallback, useMemo, useState, useEffect, useRef } from 'react'
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
  type OnNodesChange,
  type OnEdgesChange
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'

import { nodeTypes } from './nodes'
import { parseCanvas, transformCanvas, serializeCanvas } from './transform'

interface CanvasViewerProps {
  /** Canvas JSON 字符串 */
  data: string
  /** 容器类名 */
  className?: string
  /** 是否启用编辑模式 */
  editable?: boolean
  /** 内容变更回调，返回序列化后的 JSON 字符串 */
  onContentChange?: (content: string) => void
  /** dirty 状态变更回调 */
  onDirtyChange?: (dirty: boolean) => void
}

/**
 * Obsidian Canvas 文件查看器/编辑器
 * 使用 ReactFlow 渲染 .canvas 文件
 */
export function CanvasViewer({
  data,
  className,
  editable = false,
  onContentChange,
  onDirtyChange
}: CanvasViewerProps) {
  // 解析原始数据
  const initialData = useMemo(() => {
    const canvas = parseCanvas(data)
    if (!canvas) {
      return { nodes: [] as Node[], edges: [] as Edge[], originalCanvas: null }
    }
    const { nodes, edges } = transformCanvas(canvas)
    return { nodes, edges, originalCanvas: canvas }
  }, [data])

  // 使用 ReactFlow 的状态管理 hooks
  const [nodes, setNodes, onNodesChange] = useNodesState(initialData.nodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialData.edges)

  // 跟踪是否有修改
  const [isDirty, setIsDirty] = useState(false)
  const initialDataRef = useRef(data)

  // 当外部 data 变化时重置状态
  useEffect(() => {
    if (data !== initialDataRef.current) {
      initialDataRef.current = data
      const canvas = parseCanvas(data)
      if (canvas) {
        const { nodes: newNodes, edges: newEdges } = transformCanvas(canvas)
        setNodes(newNodes)
        setEdges(newEdges)
        setIsDirty(false)
      }
    }
  }, [data, setNodes, setEdges])

  // 通知 dirty 状态变化
  useEffect(() => {
    onDirtyChange?.(isDirty)
  }, [isDirty, onDirtyChange])

  // 处理节点变更
  const handleNodesChange: OnNodesChange = useCallback(
    (changes) => {
      onNodesChange(changes)
      if (editable) {
        // 检查是否有实质性变更（位置或尺寸）
        const hasRealChange = changes.some((c) => c.type === 'position' || c.type === 'dimensions')
        if (hasRealChange) {
          setIsDirty(true)
        }
      }
    },
    [onNodesChange, editable]
  )

  // 处理边变更
  const handleEdgesChange: OnEdgesChange = useCallback(
    (changes) => {
      onEdgesChange(changes)
      if (editable && changes.length > 0) {
        setIsDirty(true)
      }
    },
    [onEdgesChange, editable]
  )

  // 序列化并通知内容变更
  useEffect(() => {
    if (!editable || !isDirty || !initialData.originalCanvas) return

    const serialized = serializeCanvas(nodes, edges, initialData.originalCanvas)
    onContentChange?.(serialized)
  }, [nodes, edges, editable, isDirty, initialData.originalCanvas, onContentChange])

  if (initialData.nodes.length === 0 && !initialData.originalCanvas) {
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
        onNodesChange={handleNodesChange}
        onEdgesChange={handleEdgesChange}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        nodesDraggable={editable}
        nodesConnectable={false}
        elementsSelectable={editable}
        // 编辑模式下：只允许中键/右键平移，左键用于选择和拖拽节点
        // 只读模式下：允许左键平移
        panOnDrag={editable ? [1, 2] : true}
        selectionOnDrag={editable}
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
