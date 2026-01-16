/**
 * Excalidraw 相关类型定义
 */

// 从 excalidraw 主模块导出的类型需要自定义，因为内部类型路径较复杂
// 这里定义简化版本用于解析器

/**
 * Excalidraw 元素基础类型
 */
export interface ExcalidrawElementBase {
  id: string
  type: string
  x: number
  y: number
  width: number
  height: number
  angle: number
  strokeColor: string
  backgroundColor: string
  fillStyle: string
  strokeWidth: number
  strokeStyle: string
  roughness: number
  opacity: number
  groupIds: string[]
  frameId: string | null
  roundness: { type: number; value?: number } | null
  seed: number
  version: number
  versionNonce: number
  isDeleted: boolean
  boundElements: { id: string; type: string }[] | null
  updated: number
  link: string | null
  locked: boolean
  [key: string]: unknown
}

/**
 * Excalidraw 元素类型（简化版，包含常见类型）
 */
export type ExcalidrawElement = ExcalidrawElementBase

/**
 * Excalidraw 应用状态（简化版）
 */
export interface AppState {
  viewBackgroundColor?: string
  currentItemFontFamily?: number
  currentItemFontSize?: number
  currentItemStrokeColor?: string
  currentItemBackgroundColor?: string
  currentItemFillStyle?: string
  currentItemStrokeWidth?: number
  currentItemStrokeStyle?: string
  currentItemRoughness?: number
  currentItemOpacity?: number
  zoom?: { value: number }
  scrollX?: number
  scrollY?: number
  theme?: 'light' | 'dark'
  [key: string]: unknown
}

/**
 * 二进制文件数据
 */
export interface BinaryFileData {
  mimeType: string
  id: string
  dataURL: string
  created?: number
  lastRetrieved?: number
}

/**
 * 二进制文件集合
 */
export type BinaryFiles = Record<string, BinaryFileData>

/**
 * Excalidraw 数据模式
 * - parsed: 使用 LZString 压缩的 Base64 格式
 * - raw: 未压缩的 JSON 格式
 */
export type ExcalidrawMode = 'parsed' | 'raw'

/**
 * 解析后的 Excalidraw 数据
 */
export interface ParsedExcalidraw {
  /** 数据模式 */
  mode: ExcalidrawMode
  /** Excalidraw 元素列表 */
  elements: ExcalidrawElement[]
  /** 应用状态 */
  appState: Partial<AppState>
  /** 嵌入的二进制文件（图片等） */
  files: BinaryFiles
  /** 原始 markdown 内容（用于保存时重建） */
  rawMarkdown: string
  /** frontmatter 原始内容 */
  frontmatterRaw: string
  /** Text Elements 区域内容（保留用于重建） */
  textElementsSection: string
}

/**
 * ExcalidrawViewer 组件属性
 */
export interface ExcalidrawViewerProps {
  /** 原始 markdown 内容 */
  data: string
  /** 是否启用编辑模式 */
  editable?: boolean
  /** 内容变更回调 */
  onContentChange?: (content: string) => void
  /** dirty 状态变更回调 */
  onDirtyChange?: (dirty: boolean) => void
  /** 容器类名 */
  className?: string
}
