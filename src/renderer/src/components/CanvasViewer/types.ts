/**
 * Obsidian Canvas JSON 格式类型定义
 * @see https://jsoncanvas.org/
 */

export interface ObsidianCanvas {
  nodes: ObsidianNode[]
  edges: ObsidianEdge[]
}

export type ObsidianNodeType = 'text' | 'group' | 'file' | 'link'

export interface ObsidianNodeBase {
  id: string
  x: number
  y: number
  width: number
  height: number
  color?: string // "1" - "6" 预设颜色
}

export interface ObsidianTextNode extends ObsidianNodeBase {
  type: 'text'
  text: string // Markdown 内容
}

export interface ObsidianGroupNode extends ObsidianNodeBase {
  type: 'group'
  label?: string
  background?: string
  backgroundStyle?: 'cover' | 'ratio' | 'repeat'
}

export interface ObsidianFileNode extends ObsidianNodeBase {
  type: 'file'
  file: string // 文件路径
  subpath?: string // 文件内锚点
}

export interface ObsidianLinkNode extends ObsidianNodeBase {
  type: 'link'
  url: string
}

export type ObsidianNode =
  | ObsidianTextNode
  | ObsidianGroupNode
  | ObsidianFileNode
  | ObsidianLinkNode

export type ObsidianEdgeSide = 'top' | 'right' | 'bottom' | 'left'
export type ObsidianEdgeEnd = 'none' | 'arrow'

export interface ObsidianEdge {
  id: string
  fromNode: string
  fromSide?: ObsidianEdgeSide
  fromEnd?: ObsidianEdgeEnd
  toNode: string
  toSide?: ObsidianEdgeSide
  toEnd?: ObsidianEdgeEnd
  color?: string
  label?: string
}

// ReactFlow 节点 data 类型
export interface TextNodeData extends Record<string, unknown> {
  text: string
  color?: string
}

export interface GroupNodeData extends Record<string, unknown> {
  label?: string
  color?: string
}

export interface FileNodeData extends Record<string, unknown> {
  file: string
  subpath?: string
  color?: string
}

export interface LinkNodeData extends Record<string, unknown> {
  url: string
  color?: string
}
