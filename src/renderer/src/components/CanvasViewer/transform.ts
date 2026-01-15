import type { Node, Edge } from '@xyflow/react'
import type {
  ObsidianCanvas,
  ObsidianNode,
  TextNodeData,
  GroupNodeData,
  FileNodeData,
  LinkNodeData
} from './types'

// Obsidian 预设颜色映射
const COLOR_MAP: Record<string, string> = {
  '1': '#fb464c', // red
  '2': '#e9973f', // orange
  '3': '#e0de71', // yellow
  '4': '#44cf6e', // green
  '5': '#53dfdd', // cyan
  '6': '#a882ff' // purple
}

function getColor(colorKey?: string): string | undefined {
  if (!colorKey) return undefined
  return COLOR_MAP[colorKey] ?? colorKey
}

type CanvasNode = Node<TextNodeData | GroupNodeData | FileNodeData | LinkNodeData, string>

/**
 * 将 Obsidian Canvas JSON 转换为 ReactFlow nodes 和 edges
 */
export function transformCanvas(canvas: ObsidianCanvas): {
  nodes: CanvasNode[]
  edges: Edge[]
} {
  // 找出所有 group 节点用于判断父子关系
  const groups = canvas.nodes.filter((n) => n.type === 'group')

  // 判断节点是否在某个 group 内部
  function findParentGroup(node: ObsidianNode): string | undefined {
    if (node.type === 'group') return undefined
    for (const g of groups) {
      if (
        node.x >= g.x &&
        node.y >= g.y &&
        node.x + node.width <= g.x + g.width &&
        node.y + node.height <= g.y + g.height
      ) {
        return g.id
      }
    }
    return undefined
  }

  const nodes: CanvasNode[] = canvas.nodes.map((n) => {
    const color = getColor(n.color)
    const parentId = findParentGroup(n)

    const baseNode = {
      id: n.id,
      position: parentId
        ? {
            x: n.x - (groups.find((g) => g.id === parentId)?.x ?? 0),
            y: n.y - (groups.find((g) => g.id === parentId)?.y ?? 0)
          }
        : { x: n.x, y: n.y },
      style: { width: n.width, height: n.height },
      parentId,
      extent: parentId ? ('parent' as const) : undefined
    }

    switch (n.type) {
      case 'text':
        return {
          ...baseNode,
          type: 'textNode',
          data: { text: n.text, color } satisfies TextNodeData
        }
      case 'group':
        return {
          ...baseNode,
          type: 'groupNode',
          data: { label: n.label, color } satisfies GroupNodeData,
          zIndex: -1 // group 在底层
        }
      case 'file':
        return {
          ...baseNode,
          type: 'fileNode',
          data: { file: n.file, subpath: n.subpath, color } satisfies FileNodeData
        }
      case 'link':
        return {
          ...baseNode,
          type: 'linkNode',
          data: { url: n.url, color } satisfies LinkNodeData
        }
      default:
        return {
          ...baseNode,
          type: 'textNode',
          data: { text: '(unknown node type)', color } satisfies TextNodeData
        }
    }
  })

  const edges: Edge[] = canvas.edges.map((e) => ({
    id: e.id,
    source: e.fromNode,
    target: e.toNode,
    sourceHandle: e.fromSide,
    targetHandle: e.toSide,
    style: e.color ? { stroke: getColor(e.color) } : undefined,
    label: e.label,
    type: 'smoothstep'
  }))

  return { nodes, edges }
}

/**
 * 解析 canvas JSON 字符串
 */
export function parseCanvas(data: string): ObsidianCanvas | null {
  try {
    return JSON.parse(data) as ObsidianCanvas
  } catch {
    console.error('[CanvasViewer] Failed to parse canvas JSON')
    return null
  }
}
