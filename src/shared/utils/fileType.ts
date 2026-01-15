/**
 * 文件类型判断工具
 *
 * 统一项目中所有文件类型的判断逻辑，避免重复代码
 */

import { getFileExtension } from './path'

/**
 * 文件显示类型枚举
 *
 * 用于决定如何渲染/预览文件
 */
export enum FileDisplayType {
  /** Markdown 文件 (.md, .mdx) */
  MARKDOWN = 'markdown',
  /** Obsidian Canvas 文件 (.canvas) */
  CANVAS = 'canvas',
  /** 图片文件 */
  IMAGE = 'image',
  /** 不支持预览的文件类型 */
  UNSUPPORTED = 'unsupported'
}

/** 支持的图片扩展名 */
export const IMAGE_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.svg',
  '.ico',
  '.bmp'
])

/** 支持的 Markdown 扩展名 */
export const MARKDOWN_EXTENSIONS = new Set(['.md', '.mdx'])

/**
 * 判断路径是否为图片文件
 */
export function isImagePath(path: string): boolean {
  const ext = getFileExtension(path).toLowerCase()
  return IMAGE_EXTENSIONS.has(ext)
}

/**
 * 判断路径是否为 Markdown 文件
 */
export function isMarkdownPath(path: string): boolean {
  const ext = getFileExtension(path).toLowerCase()
  return MARKDOWN_EXTENSIONS.has(ext)
}

/**
 * 判断路径是否为 Canvas 文件
 */
export function isCanvasPath(path: string): boolean {
  return path.endsWith('.canvas')
}

/**
 * 获取文件的显示类型
 *
 * @param path 文件路径
 * @returns 文件显示类型枚举值
 *
 * @example
 * getFileDisplayType('doc.md')     // FileDisplayType.MARKDOWN
 * getFileDisplayType('image.png')  // FileDisplayType.IMAGE
 * getFileDisplayType('flow.canvas') // FileDisplayType.CANVAS
 * getFileDisplayType('data.json')  // FileDisplayType.UNSUPPORTED
 */
export function getFileDisplayType(path: string): FileDisplayType {
  if (isMarkdownPath(path)) {
    return FileDisplayType.MARKDOWN
  }
  if (isCanvasPath(path)) {
    return FileDisplayType.CANVAS
  }
  if (isImagePath(path)) {
    return FileDisplayType.IMAGE
  }
  return FileDisplayType.UNSUPPORTED
}

/**
 * 判断路径是否为可预览的文件类型
 */
export function isPreviewablePath(path: string): boolean {
  return getFileDisplayType(path) !== FileDisplayType.UNSUPPORTED
}

/**
 * 判断链接是否为相对文档链接（可导航）
 *
 * 排除 http/https 外部链接
 */
export function isRelativeDocLink(href: string): boolean {
  if (href.startsWith('http://') || href.startsWith('https://')) {
    return false
  }
  // 支持 .md, .mdx, .canvas 链接
  return href.endsWith('.md') || href.endsWith('.mdx') || href.endsWith('.canvas')
}
