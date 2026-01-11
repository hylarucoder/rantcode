import type { ThemeMode } from '@/types/theme'
import { escapeHtml } from './utils'

interface MermaidAPI {
  initialize(config: {
    startOnLoad?: boolean
    securityLevel?: string
    fontFamily?: string
    theme?: string
  }): void
  render(id: string, chart: string, element?: HTMLElement): Promise<{ svg: string }>
}

function normalizeMermaid(chart: string): string {
  // 在标签括号内将换行替换为 <br/>，避免 Mermaid parser 误判
  const stack: string[] = []
  let out = ''
  for (let i = 0; i < chart.length; i++) {
    const ch = chart[i]
    if (ch === '[' || ch === '(') {
      stack.push(ch)
      out += ch
      continue
    }
    if (ch === ']' && stack[stack.length - 1] === '[') {
      stack.pop()
      out += ch
      continue
    }
    if (ch === ')' && stack[stack.length - 1] === '(') {
      stack.pop()
      out += ch
      continue
    }
    if (ch === '\n' && stack.length > 0) {
      out += '<br/>'
      continue
    }
    out += ch
  }
  return out
}

let mermaidLightboxRoot: HTMLDivElement | null = null

function ensureMermaidLightboxRoot(): HTMLDivElement {
  if (mermaidLightboxRoot && document.body.contains(mermaidLightboxRoot)) {
    return mermaidLightboxRoot
  }
  const root = document.createElement('div')
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-modal', 'true')
  root.style.position = 'fixed'
  root.style.inset = '0'
  root.style.display = 'none'
  root.style.alignItems = 'center'
  root.style.justifyContent = 'center'
  root.style.backgroundColor = 'rgba(15,23,42,0.8)' // 近似 bg-slate-900/80
  root.style.zIndex = '9999'
  root.addEventListener('click', () => {
    root.style.display = 'none'
    root.innerHTML = ''
  })
  document.body.appendChild(root)
  mermaidLightboxRoot = root
  return root
}

function openMermaidLightbox(svg: string): void {
  if (!svg.trim()) return
  const root = ensureMermaidLightboxRoot()
  root.innerHTML = ''

  const inner = document.createElement('div')
  inner.style.width = '90vw'
  inner.style.maxWidth = '1200px'
  inner.style.maxHeight = '90vh'
  inner.style.backgroundColor = 'rgba(15,23,42,1)' // 近似 bg-slate-900
  inner.style.borderRadius = '0.75rem'
  inner.style.padding = '1rem'
  inner.style.boxShadow = '0 20px 45px rgba(0,0,0,0.45)'
  inner.style.overflow = 'auto'
  inner.style.position = 'relative'
  inner.addEventListener('click', (e) => {
    e.stopPropagation()
  })

  const close = document.createElement('button')
  close.type = 'button'
  close.textContent = '×'
  close.setAttribute('aria-label', 'Close')
  close.style.position = 'absolute'
  close.style.top = '0.25rem'
  close.style.right = '0.5rem'
  close.style.fontSize = '1.25rem'
  close.style.lineHeight = '1'
  close.style.background = 'transparent'
  close.style.border = 'none'
  close.style.color = '#e5e7eb' // slate-200
  close.style.cursor = 'pointer'
  close.addEventListener('click', (e) => {
    e.stopPropagation()
    root.style.display = 'none'
    root.innerHTML = ''
  })

  const content = document.createElement('div')
  content.innerHTML = svg

  const svgEl = content.querySelector('svg')
  if (svgEl instanceof SVGElement) {
    svgEl.style.width = '100%'
    svgEl.style.height = 'auto'
    svgEl.style.maxHeight = '80vh'
    svgEl.style.display = 'block'
  }

  inner.appendChild(close)
  inner.appendChild(content)
  root.appendChild(inner)
  root.style.display = 'flex'
}

function collectMermaidBlocks(root: HTMLElement): HTMLDivElement[] {
  const replacements: HTMLDivElement[] = []
  // 查找 mermaid 代码块：
  // 1. 标准格式: pre > code.language-mermaid
  // 2. 带 data-language 属性: pre[data-language="mermaid"]
  // 3. shiki 处理后可能的格式
  const selectors = [
    'pre > code.language-mermaid',
    'pre[data-language="mermaid"] > code',
    'pre[data-language="mermaid"]'
  ]

  const processedPres = new Set<HTMLElement>()

  for (const selector of selectors) {
    const elements = root.querySelectorAll(selector) as NodeListOf<HTMLElement>
    elements.forEach((el) => {
      const pre = el.tagName === 'PRE' ? el : (el.closest('pre') as HTMLElement | null)
      if (!pre || processedPres.has(pre)) return
      if (pre.closest('.mermaid-error')) return

      processedPres.add(pre)

      // 获取代码内容
      const codeEl = pre.tagName === 'PRE' ? pre.querySelector('code') : el
      const raw = codeEl?.textContent ?? pre.textContent ?? ''
      if (!raw.trim()) return

      const container = document.createElement('div')
      container.className = 'mermaid'
      // 保留原始文本内容，交给 mermaid 运行时解析
      container.textContent = raw
      pre.replaceWith(container)
      replacements.push(container)
    })
  }
  return replacements
}

/**
 * 检查元素是否在 DOM 中且可见（Mermaid 渲染需要元素可见以计算尺寸）
 */
function isElementVisible(el: HTMLElement): boolean {
  return document.body.contains(el) && el.offsetParent !== null
}

/**
 * 等待元素变为可见，带超时
 */
async function waitForElementVisible(el: HTMLElement, timeout = 500): Promise<boolean> {
  if (isElementVisible(el)) return true

  const start = Date.now()
  while (Date.now() - start < timeout) {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    if (isElementVisible(el)) return true
  }
  return false
}

// 每一帧最多渲染的 Mermaid 图数量，避免一次性阻塞主线程
const MERMAID_BATCH_SIZE = 4

function renderMermaidError(el: HTMLElement, error: unknown, chartRaw: string, isInit = false): void {
  const title = isInit ? 'Mermaid 初始化失败：' : 'Mermaid 解析失败：'
  const message = (error instanceof Error ? error.message : String(error)) || 'Unknown error'
  const stack = error instanceof Error && error.stack ? error.stack : message
  el.innerHTML = `
    <div class="mermaid-error" role="alert">
      <div><strong>${title}${escapeHtml(message)}</strong></div>
      <pre class="mermaid-error-msg">${escapeHtml(stack)}</pre>
      <pre><code class="language-mermaid-source">${escapeHtml(chartRaw)}</code></pre>
    </div>
  `
  el.setAttribute('data-mermaid-processed', 'error')
}

function attachLightboxHandler(el: HTMLElement): void {
  if (el.getAttribute('data-mermaid-lightbox')) return
  el.style.cursor = 'zoom-in'
  el.setAttribute('data-mermaid-lightbox', '1')
  el.addEventListener('click', (event) => {
    event.stopPropagation()
    openMermaidLightbox(el.innerHTML)
  })
}

async function initializeMermaid(theme: ThemeMode): Promise<MermaidAPI> {
  const mod = await import('mermaid')
  const mermaid = mod.default as MermaidAPI
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'loose',
    fontFamily: 'inherit',
    theme: theme === 'dark' ? 'dark' : 'default'
  })
  return mermaid
}

async function renderMermaidOnce(
  mermaid: MermaidAPI,
  el: HTMLElement,
  id: string,
  chart: string
): Promise<void> {
  if (!isElementVisible(el)) {
    throw new Error('Element not visible in DOM')
  }
  const { svg } = await mermaid.render(id, chart, el)
  if (!document.body.contains(el)) return
  el.innerHTML = svg
  el.setAttribute('data-mermaid-processed', '1')
  attachLightboxHandler(el)
}

async function renderMermaidWithRetry(
  mermaid: MermaidAPI,
  el: HTMLElement,
  id: string,
  chart: string,
  chartRaw: string
): Promise<void> {
  const visible = await waitForElementVisible(el)
  if (!visible) return

  try {
    await renderMermaidOnce(mermaid, el, id, chart)
  } catch (err1: unknown) {
    if (err1 instanceof Error && err1.message === 'Element not visible in DOM') return

    console.warn('Mermaid first attempt failed, retrying…', err1)
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    if (!isElementVisible(el)) return

    try {
      await renderMermaidOnce(mermaid, el, id, chart)
    } catch (err2: unknown) {
      if (err2 instanceof Error && err2.message === 'Element not visible in DOM') return
      console.error('Mermaid render error (after retry):', err2)
      renderMermaidError(el, err2, chartRaw)
    }
  }
}

function createRenderTasks(mermaid: MermaidAPI, containers: HTMLDivElement[]): (() => Promise<void>)[] {
  let sequenceIndex = 0
  return containers.map((el) => {
    const id = `mmd-${Date.now()}-${sequenceIndex++}`
    const chartRaw = el.textContent ?? ''
    const chart = normalizeMermaid(chartRaw)
    return () => renderMermaidWithRetry(mermaid, el, id, chart, chartRaw)
  })
}

async function renderBatch(tasks: (() => Promise<void>)[]): Promise<void> {
  for (let i = 0; i < tasks.length; i += MERMAID_BATCH_SIZE) {
    const batch = tasks.slice(i, i + MERMAID_BATCH_SIZE)
    await Promise.all(batch.map((fn) => fn()))
    if (i + MERMAID_BATCH_SIZE < tasks.length) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    }
  }
}

export async function renderMermaidIn(root: HTMLElement, theme: ThemeMode): Promise<void> {
  const containers = collectMermaidBlocks(root)
  if (containers.length === 0) return
  if (!document.body.contains(root)) return

  let mermaid: MermaidAPI
  try {
    mermaid = await initializeMermaid(theme)
  } catch (e: unknown) {
    console.error('Mermaid bootstrap failed:', e)
    containers.forEach((el) => renderMermaidError(el, e, el.textContent ?? '', true))
    return
  }

  const tasks = createRenderTasks(mermaid, containers)
  await renderBatch(tasks)
}
