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

// 反向颜色映射：hex -> key
const REVERSE_COLOR_MAP: Record<string, string> = Object.fromEntries(
  Object.entries(COLOR_MAP).map(([k, v]) => [v.toLowerCase(), k])
)

function getColorKey(hexColor?: string): string | undefined {
  if (!hexColor) return undefined
  const key = REVERSE_COLOR_MAP[hexColor.toLowerCase()]
  return key ?? hexColor
}

/**
 * 将 ReactFlow nodes 和 edges 序列化回 Obsidian Canvas JSON
 */
export function serializeCanvas(
  nodes: Node[],
  _edges: Edge[],
  originalCanvas: ObsidianCanvas
): string {
  // 构建 group 节点位置映射，用于计算子节点的绝对位置
  const groupPositions = new Map<string, { x: number; y: number }>()
  for (const node of nodes) {
    if (node.type === 'groupNode') {
      groupPositions.set(node.id, {
        x: node.position.x,
        y: node.position.y
      })
    }
  }

  // 创建原始节点的 Map 用于保留额外属性
  const originalNodeMap = new Map<string, ObsidianNode>()
  for (const n of originalCanvas.nodes) {
    originalNodeMap.set(n.id, n)
  }

  const obsidianNodes: ObsidianNode[] = nodes.map((node) => {
    const original = originalNodeMap.get(node.id)
    const data = node.data as TextNodeData | GroupNodeData | FileNodeData | LinkNodeData

    // 计算绝对位置（如果有 parent，需要加上 parent 的位置）
    let absoluteX = node.position.x
    let absoluteY = node.position.y
    if (node.parentId) {
      const parentPos = groupPositions.get(node.parentId)
      if (parentPos) {
        absoluteX += parentPos.x
        absoluteY += parentPos.y
      }
    }

    // 获取尺寸（从 style 或 measured 中获取）
    const width = (node.measured?.width ?? (node.style?.width as number)) || original?.width || 200
    const height =
      (node.measured?.height ?? (node.style?.height as number)) || original?.height || 100

    // 基础属性
    const base = {
      id: node.id,
      x: Math.round(absoluteX),
      y: Math.round(absoluteY),
      width: Math.round(width),
      height: Math.round(height),
      color: getColorKey(data.color)
    }

    // 根据节点类型构建完整节点
    switch (node.type) {
      case 'textNode': {
        const textData = data as TextNodeData
        const originalText = original?.type === 'text' ? original : null
        return {
          ...base,
          type: 'text' as const,
          text: textData.text ?? originalText?.text ?? ''
        }
      }
      case 'groupNode': {
        const groupData = data as GroupNodeData
        const originalGroup = original?.type === 'group' ? original : null
        return {
          ...base,
          type: 'group' as const,
          label: groupData.label ?? originalGroup?.label,
          background: originalGroup?.background,
          backgroundStyle: originalGroup?.backgroundStyle
        }
      }
      case 'fileNode': {
        const fileData = data as FileNodeData
        const originalFile = original?.type === 'file' ? original : null
        return {
          ...base,
          type: 'file' as const,
          file: fileData.file ?? originalFile?.file ?? '',
          subpath: fileData.subpath ?? originalFile?.subpath
        }
      }
      case 'linkNode': {
        const linkData = data as LinkNodeData
        const originalLink = original?.type === 'link' ? original : null
        return {
          ...base,
          type: 'link' as const,
          url: linkData.url ?? originalLink?.url ?? ''
        }
      }
      default:
        // 保留原始节点
        return original ?? { ...base, type: 'text' as const, text: '' }
    }
  })

  // 保留原始 edges（目前不支持编辑 edges）
  const obsidianEdges = originalCanvas.edges

  const result: ObsidianCanvas = {
    nodes: obsidianNodes,
    edges: obsidianEdges
  }

  return JSON.stringify(result, null, '\t')
}
