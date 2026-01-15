/**
 * TOC (Table of Contents) 提取工具
 *
 * 从渲染后的 HTML 容器中提取标题，生成目录结构
 */

export interface TocItem {
  /** 标题文本 */
  text: string
  /** 标题级别 (1-6) */
  level: number
  /** 在 headings 列表中的索引，用于点击定位 */
  index: number
}

/**
 * 从 HTML 容器中提取 TOC 目录
 *
 * 提取 h1, h2, h3 标题，生成目录结构
 *
 * @param container 渲染后的 HTML 容器元素
 * @returns TOC 条目数组
 *
 * @example
 * const toc = extractTocFromContainer(containerRef.current)
 * // [{ text: 'Introduction', level: 1, index: 0 }, ...]
 */
export function extractTocFromContainer(container: HTMLElement): TocItem[] {
  const headings = Array.from(
    container.querySelectorAll('h1, h2, h3') as NodeListOf<HTMLHeadingElement>
  )

  return headings
    .map((el, index) => ({
      text: (el.textContent || '').trim(),
      level: Number(el.tagName.substring(1)) || 2,
      index
    }))
    .filter((item) => item.text.length > 0)
}

/**
 * 滚动到指定索引的标题
 *
 * @param container 容器元素
 * @param index 目标标题在 headings 列表中的索引
 */
export function scrollToHeading(container: HTMLElement, index: number): void {
  const headings = container.querySelectorAll('h1, h2, h3') as NodeListOf<HTMLHeadingElement>
  const target = headings[index]
  if (target) {
    target.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}
