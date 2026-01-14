import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkGfm from 'remark-gfm'
import remarkRehype from 'remark-rehype'
import rehypeRaw from 'rehype-raw'
import rehypeStringify from 'rehype-stringify'
import rehypeSanitize, { defaultSchema, type Options as SanitizeSchema } from 'rehype-sanitize'
import rehypeShiki, { type RehypeShikiOptions } from '@shikijs/rehype'
import {
  createHighlighter,
  type Highlighter,
  type BundledLanguage,
  type LanguageInput
} from 'shiki'
import type { Root, Element, RootContent } from 'hast'
import type { ThemeMode } from '@/types/theme'

/**
 * rehype 插件：在 shiki 处理之前保护 mermaid 代码块，
 * 确保 `language-mermaid` class 被保留用于后续渲染。
 */
function rehypeProtectMermaid() {
  const walkNode = (node: RootContent | Root): void => {
    if (node.type !== 'element') {
      if ('children' in node && Array.isArray(node.children)) {
        node.children.forEach(walkNode)
      }
      return
    }
    const el = node as Element
    if (el.tagName === 'pre') {
      const codeChild = el.children.find(
        (c): c is Element => c.type === 'element' && c.tagName === 'code'
      )
      if (codeChild) {
        const classNames = codeChild.properties?.className
        if (Array.isArray(classNames)) {
          const isMermaid = classNames.some(
            (c) => typeof c === 'string' && c.includes('language-mermaid')
          )
          if (isMermaid) {
            // 标记为 mermaid，让 shiki 跳过
            el.properties = el.properties || {}
            el.properties['data-language'] = 'mermaid'
          }
        }
      }
    }
    if (el.children) {
      el.children.forEach(walkNode)
    }
  }
  return (tree: Root) => {
    walkNode(tree)
  }
}

/**
 * Emoji Unicode 范围正则表达式
 * 覆盖常见 emoji 范围（表情、符号、修饰符等）
 */
const EMOJI_REGEX = /(\p{Emoji_Presentation}|\p{Extended_Pictographic})/gu

/**
 * rehype 插件：将 emoji 字符包裹在 <span class="emoji"> 中
 * 用于在深色模式下应用降亮滤镜
 */
function rehypeWrapEmoji() {
  const processTextNode = (text: string): (Element | { type: 'text'; value: string })[] => {
    const parts: (Element | { type: 'text'; value: string })[] = []
    let lastIndex = 0
    let match: RegExpExecArray | null

    while ((match = EMOJI_REGEX.exec(text)) !== null) {
      // 添加 emoji 前的普通文本
      if (match.index > lastIndex) {
        parts.push({ type: 'text', value: text.slice(lastIndex, match.index) })
      }
      // 包裹 emoji
      parts.push({
        type: 'element',
        tagName: 'span',
        properties: { className: ['emoji'] },
        children: [{ type: 'text', value: match[0] }]
      })
      lastIndex = match.index + match[0].length
    }

    // 添加剩余文本
    if (lastIndex < text.length) {
      parts.push({ type: 'text', value: text.slice(lastIndex) })
    }

    return parts.length > 0 ? parts : [{ type: 'text', value: text }]
  }

  const walkNode = (node: RootContent | Root): void => {
    if (node.type === 'element') {
      const el = node as Element
      // 跳过 code/pre 块，避免干扰代码高亮
      if (el.tagName === 'code' || el.tagName === 'pre') {
        return
      }
      if (el.children) {
        const newChildren: Element['children'] = []
        for (const child of el.children) {
          if (child.type === 'text' && EMOJI_REGEX.test(child.value)) {
            // 重置正则 lastIndex
            EMOJI_REGEX.lastIndex = 0
            newChildren.push(...processTextNode(child.value))
          } else {
            walkNode(child)
            newChildren.push(child)
          }
        }
        el.children = newChildren
      }
    } else if ('children' in node && Array.isArray(node.children)) {
      node.children.forEach(walkNode)
    }
  }

  return (tree: Root) => {
    walkNode(tree)
  }
}

type MarkdownProcessor = (markdown: string) => Promise<string>

const PROCESSORS: Partial<Record<ThemeMode, MarkdownProcessor>> = {}

type ThemeName = 'vitesse-light' | 'vitesse-dark'

const THEME_BY_MODE: Record<ThemeMode, ThemeName> = {
  light: 'vitesse-light',
  dark: 'vitesse-dark',
  system: 'vitesse-light' // fallback for system mode
}

const SUPPORTED_LANGS = [
  'typescript',
  'tsx',
  'javascript',
  'jsx',
  'json',
  'bash',
  'shell',
  'markdown',
  'md',
  'yaml',
  'python',
  'go',
  'rust',
  'html',
  'css',
  'scss',
  'java',
  'c',
  'cpp'
] as const

// Rehype/Shiki expect a union type of bundled language IDs; cast once for reuse
const REHYPE_LANGS = SUPPORTED_LANGS as unknown as (BundledLanguage | LanguageInput)[]

// Cache sanitize schema at module level - same for all theme modes
type AttrMap = Record<string, string[] | true>
const ds = defaultSchema as unknown as { tagNames?: string[]; attributes?: AttrMap }

// Helper to get default attributes for a tag
const getDefaultAttrs = (tag: string): string[] =>
  ((ds.attributes as AttrMap)?.[tag] ?? []) as string[]

// Shared SVG attribute sets to reduce duplication
const SVG_CORE_ATTRS = ['className', 'style']
const SVG_PAINT_ATTRS = ['fill', 'stroke', 'stroke-width', 'opacity']
const SVG_SHAPE_ATTRS = [...SVG_CORE_ATTRS, ...SVG_PAINT_ATTRS]
const SVG_MARKER_REFS = ['marker-start', 'marker-mid', 'marker-end']

// Table tags that need no extra attributes beyond defaults
const TABLE_TAGS = ['table', 'thead', 'tbody', 'tfoot', 'tr', 'colgroup'] as const

// SVG tags for Mermaid diagrams
const SVG_TAGS = [
  'svg',
  'g',
  'path',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
  'text',
  'defs',
  'marker',
  'clipPath',
  'pattern',
  'style',
  'title',
  'desc'
] as const

const SANITIZE_SCHEMA: SanitizeSchema = {
  ...defaultSchema,
  tagNames: [
    ...(ds.tagNames ?? []),
    'table',
    'thead',
    'tbody',
    'tfoot',
    'tr',
    'th',
    'td',
    'caption',
    'colgroup',
    'col',
    ...SVG_TAGS
  ],
  attributes: {
    ...ds.attributes,
    // HTML elements
    a: [...getDefaultAttrs('a'), 'href', 'rel', 'target'],
    img: [...getDefaultAttrs('img'), 'src', 'alt'],
    code: [...getDefaultAttrs('code'), 'className'],
    pre: [...getDefaultAttrs('pre'), 'className'],
    span: [...getDefaultAttrs('span'), 'className', 'style'],
    h1: [...getDefaultAttrs('h1'), 'id'],
    h2: [...getDefaultAttrs('h2'), 'id'],
    h3: [...getDefaultAttrs('h3'), 'id'],
    h4: [...getDefaultAttrs('h4'), 'id'],
    // Table elements
    ...Object.fromEntries(TABLE_TAGS.map((tag) => [tag, getDefaultAttrs(tag)])),
    th: [...getDefaultAttrs('th'), 'colspan', 'rowspan', 'align'],
    td: [...getDefaultAttrs('td'), 'colspan', 'rowspan', 'align'],
    col: [...getDefaultAttrs('col'), 'span'],
    // SVG elements for Mermaid output
    svg: [
      ...getDefaultAttrs('svg'),
      'xmlns',
      'viewBox',
      'width',
      'height',
      'preserveAspectRatio',
      ...SVG_CORE_ATTRS,
      'aria-label',
      'role'
    ],
    g: [...getDefaultAttrs('g'), 'id', 'transform', ...SVG_CORE_ATTRS],
    path: [...getDefaultAttrs('path'), 'd', 'transform', ...SVG_SHAPE_ATTRS, ...SVG_MARKER_REFS],
    rect: [...getDefaultAttrs('rect'), 'x', 'y', 'width', 'height', 'rx', 'ry', ...SVG_SHAPE_ATTRS],
    circle: [...getDefaultAttrs('circle'), 'cx', 'cy', 'r', ...SVG_SHAPE_ATTRS],
    ellipse: [...getDefaultAttrs('ellipse'), 'cx', 'cy', 'rx', 'ry', ...SVG_SHAPE_ATTRS],
    line: [
      ...getDefaultAttrs('line'),
      'x1',
      'y1',
      'x2',
      'y2',
      ...SVG_SHAPE_ATTRS,
      'marker-start',
      'marker-end'
    ],
    polyline: [...getDefaultAttrs('polyline'), 'points', ...SVG_SHAPE_ATTRS],
    polygon: [...getDefaultAttrs('polygon'), 'points', ...SVG_SHAPE_ATTRS],
    text: [
      ...getDefaultAttrs('text'),
      'x',
      'y',
      'dx',
      'dy',
      'text-anchor',
      'dominant-baseline',
      'font-family',
      'font-size',
      'font-weight',
      'transform',
      ...SVG_SHAPE_ATTRS
    ],
    marker: [
      ...getDefaultAttrs('marker'),
      'id',
      'viewBox',
      'refX',
      'refY',
      'markerWidth',
      'markerHeight',
      'orient',
      'markerUnits',
      ...SVG_CORE_ATTRS
    ],
    defs: getDefaultAttrs('defs'),
    clipPath: [...getDefaultAttrs('clipPath'), 'id'],
    pattern: [...getDefaultAttrs('pattern'), 'id', 'patternUnits', 'width', 'height', 'x', 'y'],
    style: [...getDefaultAttrs('style'), 'type']
  }
}

let highlighterPromise: Promise<Highlighter> | null = null
// Keep a warm highlighter to prefetch Shiki assets for faster first render.
// Note: rehypeShiki manages its own singleton internally. We do not pass
// the highlighter via options to avoid mismatched types; this is only for warmup.
async function getHighlighterInstance(): Promise<Highlighter> {
  if (!highlighterPromise) {
    highlighterPromise = createHighlighter({
      themes: Object.values(THEME_BY_MODE),
      langs: REHYPE_LANGS
    })
  }
  return highlighterPromise
}

async function getProcessor(mode: ThemeMode): Promise<MarkdownProcessor> {
  if (!PROCESSORS[mode]) {
    const themeName = THEME_BY_MODE[mode] ?? 'vitesse-light'
    // Warm load shiki assets in background
    void getHighlighterInstance()

    const base = unified()
      .use(remarkParse)
      .use(remarkGfm)
      // 转到 HAST，允许内联 HTML（后续再 sanitize）
      .use(remarkRehype, { allowDangerousHtml: true })
      .use(rehypeRaw)
      // Sanitize raw HTML with a conservative allowlist that still preserves
      // Shiki's inline styles and classes for syntax highlighting.
      // Use cached SANITIZE_SCHEMA to avoid rebuilding on every call.
      .use(rehypeSanitize, SANITIZE_SCHEMA)
      // 保护 mermaid 代码块，避免被 shiki 处理
      .use(rehypeProtectMermaid)
      .use(rehypeShiki as unknown as (this: unknown, ...args: [RehypeShikiOptions]) => void, {
        theme: themeName,
        langs: REHYPE_LANGS
      } satisfies RehypeShikiOptions)
      // Emoji 包裹，用于深色模式降亮
      .use(rehypeWrapEmoji)
      .use(rehypeStringify)

    PROCESSORS[mode] = async (markdown: string) => {
      const file = await base.process(markdown)
      return String(file)
    }
  }
  return PROCESSORS[mode]!
}

export async function renderMarkdown(markdown: string, mode: ThemeMode = 'light'): Promise<string> {
  const run = await getProcessor(mode)
  return run(markdown)
}

export async function preloadMarkdownRenderers(
  modes: ThemeMode[] = ['light', 'dark']
): Promise<void> {
  await Promise.all(modes.map((mode) => getProcessor(mode)))
}
