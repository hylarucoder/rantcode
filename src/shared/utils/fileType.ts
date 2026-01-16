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
  /** Markdown 文件 (.md, .mdx, .markdown) */
  MARKDOWN = 'markdown',
  /** Obsidian Canvas 文件 (.canvas) */
  CANVAS = 'canvas',
  /** Excalidraw 绘图文件 (.excalidraw.md, .excalidraw) */
  EXCALIDRAW = 'excalidraw',
  /** 图片文件 */
  IMAGE = 'image',
  /** 视频文件 */
  VIDEO = 'video',
  /** 音频文件 */
  AUDIO = 'audio',
  /** PDF 文档 */
  PDF = 'pdf',
  /** 纯文本文件 */
  TEXT = 'text',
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
  '.bmp',
  '.avif',
  '.tiff',
  '.tif',
  '.heic',
  '.heif',
  '.jfif',
  '.apng'
])

/** 支持的视频扩展名 */
export const VIDEO_EXTENSIONS = new Set(['.mp4', '.webm', '.mov', '.ogv', '.m4v', '.avi', '.mkv'])

/** 支持的音频扩展名 */
export const AUDIO_EXTENSIONS = new Set([
  '.mp3',
  '.wav',
  '.ogg',
  '.m4a',
  '.flac',
  '.aac',
  '.opus',
  '.weba',
  '.aiff',
  '.aif'
])

/** 支持的 Markdown 扩展名 */
export const MARKDOWN_EXTENSIONS = new Set(['.md', '.mdx', '.markdown'])

/** 支持的纯文本扩展名 */
export const TEXT_EXTENSIONS = new Set(['.txt'])

/**
 * 判断路径是否为图片文件
 */
export function isImagePath(path: string): boolean {
  const ext = getFileExtension(path).toLowerCase()
  return IMAGE_EXTENSIONS.has(ext)
}

/**
 * 判断路径是否为视频文件
 */
export function isVideoPath(path: string): boolean {
  const ext = getFileExtension(path).toLowerCase()
  return VIDEO_EXTENSIONS.has(ext)
}

/**
 * 判断路径是否为音频文件
 */
export function isAudioPath(path: string): boolean {
  const ext = getFileExtension(path).toLowerCase()
  return AUDIO_EXTENSIONS.has(ext)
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
 * 判断路径是否为 PDF 文件
 */
export function isPdfPath(path: string): boolean {
  return path.toLowerCase().endsWith('.pdf')
}

/**
 * 判断路径是否为纯文本文件
 */
export function isTextPath(path: string): boolean {
  const ext = getFileExtension(path).toLowerCase()
  return TEXT_EXTENSIONS.has(ext)
}

/**
 * 判断路径是否为 Excalidraw 文件
 *
 * 支持 .excalidraw.md (Obsidian 格式) 和 .excalidraw (原生格式)
 */
export function isExcalidrawPath(path: string): boolean {
  const lower = path.toLowerCase()
  return lower.endsWith('.excalidraw.md') || lower.endsWith('.excalidraw')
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
  // Excalidraw 必须在 Markdown 之前检查（因为 .excalidraw.md 也是 .md 后缀）
  if (isExcalidrawPath(path)) {
    return FileDisplayType.EXCALIDRAW
  }
  if (isMarkdownPath(path)) {
    return FileDisplayType.MARKDOWN
  }
  if (isCanvasPath(path)) {
    return FileDisplayType.CANVAS
  }
  if (isImagePath(path)) {
    return FileDisplayType.IMAGE
  }
  if (isVideoPath(path)) {
    return FileDisplayType.VIDEO
  }
  if (isAudioPath(path)) {
    return FileDisplayType.AUDIO
  }
  if (isPdfPath(path)) {
    return FileDisplayType.PDF
  }
  if (isTextPath(path)) {
    return FileDisplayType.TEXT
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
  // 支持 .md, .mdx, .markdown, .canvas, .excalidraw.md, .excalidraw, .txt 链接
  return (
    href.endsWith('.md') ||
    href.endsWith('.mdx') ||
    href.endsWith('.markdown') ||
    href.endsWith('.canvas') ||
    href.endsWith('.excalidraw') ||
    href.endsWith('.txt')
  )
}
