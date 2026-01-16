/**
 * Excalidraw Markdown 文件解析器
 *
 * 支持 Obsidian Excalidraw 插件的 .excalidraw.md 格式
 * 包括 parsed (LZString 压缩) 和 raw (未压缩) 两种模式
 */

import LZString from 'lz-string'
import type {
  ParsedExcalidraw,
  ExcalidrawMode,
  ExcalidrawElement,
  AppState,
  BinaryFiles
} from './types'

/**
 * 从 markdown 内容中提取 frontmatter
 */
function extractFrontmatter(content: string): { raw: string; mode: ExcalidrawMode } | null {
  const match = content.match(/^---\n([\s\S]*?)\n---/)
  if (!match) return null

  const raw = match[1]
  // 检查 excalidraw-plugin 字段确定模式
  const mode: ExcalidrawMode = raw.includes('excalidraw-plugin: parsed') ? 'parsed' : 'raw'

  return { raw, mode }
}

/**
 * 从 markdown 内容中提取 Text Elements 区域
 */
function extractTextElementsSection(content: string): string {
  // Text Elements 区域位于 frontmatter 之后，%% 之前
  const afterFrontmatter = content.replace(/^---\n[\s\S]*?\n---\n/, '')
  const beforeDrawing = afterFrontmatter.split(/\n%%\s*\n/)[0] || ''
  return beforeDrawing.trim()
}

/**
 * 从 markdown 内容中提取压缩的 JSON 数据
 */
function extractCompressedJson(content: string): string | null {
  // 匹配 ```compressed-json 代码块
  const match = content.match(/```compressed-json\n([\s\S]*?)\n```/)
  if (!match) return null
  return match[1]
}

/**
 * 从 markdown 内容中提取原始 JSON 数据（raw 模式）
 */
function extractRawJson(content: string): string | null {
  // raw 模式下 JSON 在 ```json 代码块中
  const match = content.match(/```json\n([\s\S]*?)\n```/)
  if (!match) {
    // 或者直接在 %% 标记之间
    const match2 = content.match(/%%\n([\s\S]*?)\n%%/)
    return match2?.[1] || null
  }
  return match[1]
}

/**
 * 解压 LZString Base64 编码的数据
 */
function decompressData(compressed: string): string | null {
  // 移除所有换行符
  const cleaned = compressed.replace(/[\n\r]/g, '')
  try {
    const decompressed = LZString.decompressFromBase64(cleaned)
    return decompressed
  } catch (err) {
    console.error('[ExcalidrawParser] Decompression failed:', err)
    return null
  }
}

/**
 * 压缩数据为 LZString Base64 格式
 */
function compressData(data: string): string {
  const compressed = LZString.compressToBase64(data)
  // 每 256 字符添加换行，保持可读性
  const chunks: string[] = []
  for (let i = 0; i < compressed.length; i += 256) {
    chunks.push(compressed.slice(i, i + 256))
  }
  return chunks.join('\n\n')
}

/**
 * 解析 Excalidraw 数据 JSON
 */
function parseExcalidrawData(jsonStr: string): {
  elements: ExcalidrawElement[]
  appState: Partial<AppState>
  files: BinaryFiles
} | null {
  try {
    const data = JSON.parse(jsonStr) as {
      elements?: ExcalidrawElement[]
      appState?: Partial<AppState>
      files?: BinaryFiles
    }
    return {
      elements: data.elements ?? [],
      appState: data.appState ?? {},
      files: data.files ?? {}
    }
  } catch (err) {
    console.error('[ExcalidrawParser] JSON parse failed:', err)
    return null
  }
}

/**
 * 解析 Excalidraw Markdown 文件
 *
 * @param content 原始 markdown 内容
 * @returns 解析后的 Excalidraw 数据，解析失败返回 null
 */
export function parseExcalidrawMd(content: string): ParsedExcalidraw | null {
  // 1. 提取 frontmatter 和模式
  const frontmatter = extractFrontmatter(content)
  if (!frontmatter) {
    console.error('[ExcalidrawParser] No frontmatter found')
    return null
  }

  // 2. 提取 Text Elements 区域
  const textElementsSection = extractTextElementsSection(content)

  // 3. 根据模式提取和解析数据
  let jsonStr: string | null = null

  if (frontmatter.mode === 'parsed') {
    // 压缩模式：提取 compressed-json 并解压
    const compressed = extractCompressedJson(content)
    if (!compressed) {
      console.error('[ExcalidrawParser] No compressed-json block found')
      return null
    }
    jsonStr = decompressData(compressed)
  } else {
    // 原始模式：直接提取 JSON
    jsonStr = extractRawJson(content)
  }

  if (!jsonStr) {
    console.error('[ExcalidrawParser] Failed to extract/decompress data')
    return null
  }

  // 4. 解析 JSON 数据
  const data = parseExcalidrawData(jsonStr)
  if (!data) {
    return null
  }

  return {
    mode: frontmatter.mode,
    elements: data.elements,
    appState: data.appState,
    files: data.files,
    rawMarkdown: content,
    frontmatterRaw: frontmatter.raw,
    textElementsSection
  }
}

/**
 * 序列化 Excalidraw 数据回 Markdown 格式
 *
 * @param parsed 原始解析数据（用于保留结构）
 * @param elements 更新后的元素
 * @param appState 更新后的应用状态
 * @param files 更新后的文件
 * @returns 序列化后的 markdown 内容
 */
export function serializeExcalidrawMd(
  parsed: ParsedExcalidraw,
  elements: ExcalidrawElement[],
  appState: Partial<AppState>,
  files: BinaryFiles
): string {
  // 1. 构建 JSON 数据
  const data = { elements, appState, files }
  let jsonStr = JSON.stringify(data)

  // 2. 根据模式压缩
  let dataBlock: string
  if (parsed.mode === 'parsed') {
    const compressed = compressData(jsonStr)
    dataBlock = '```compressed-json\n' + compressed + '\n```'
  } else {
    dataBlock = '```json\n' + jsonStr + '\n```'
  }

  // 3. 重建 markdown 内容
  // 替换原有的数据块
  let result = parsed.rawMarkdown

  if (parsed.mode === 'parsed') {
    result = result.replace(/```compressed-json\n[\s\S]*?\n```/, dataBlock)
  } else {
    result = result.replace(/```json\n[\s\S]*?\n```/, dataBlock)
  }

  return result
}

/**
 * 验证内容是否为有效的 Excalidraw Markdown 格式
 */
export function isValidExcalidrawMd(content: string): boolean {
  const frontmatter = extractFrontmatter(content)
  if (!frontmatter) return false

  if (frontmatter.mode === 'parsed') {
    return extractCompressedJson(content) !== null
  } else {
    return extractRawJson(content) !== null
  }
}
