import type { FsBase } from '@shared/constants'
import { DEFAULT_FS_BASE } from '@shared/constants'
import { resolveRelativePath } from '@/features/workspace/utils/pathResolver'

const SKIP_PREFIXES = ['http://', 'https://', 'data:', 'blob:', 'local-file:', 'file:']

function splitSuffix(src: string): { path: string; suffix: string } {
  const match = src.match(/[?#]/)
  if (!match || match.index === undefined) {
    return { path: src, suffix: '' }
  }
  return { path: src.slice(0, match.index), suffix: src.slice(match.index) }
}

function shouldSkip(src: string): boolean {
  const lowered = src.trim().toLowerCase()
  return SKIP_PREFIXES.some((prefix) => lowered.startsWith(prefix))
}

export function buildLocalFileUrl(vaultId: string, base: FsBase, relativePath: string): string {
  // Encode each path segment separately to preserve /
  const encodedPath = relativePath.split('/').map(encodeURIComponent).join('/')
  return `local-file://${vaultId}/${base}/${encodedPath}`
}

export function resolveDocImageSrc(opts: {
  src: string
  docPath?: string | null
  vaultId?: string | null
  base?: FsBase
}): string | null {
  const { src, docPath, vaultId, base = DEFAULT_FS_BASE } = opts
  if (!src || !vaultId || shouldSkip(src)) return null

  const { path, suffix } = splitSuffix(src.trim())
  if (!path) return null

  const resolvedPath = path.startsWith('/')
    ? path.replace(/^\/+/, '')
    : docPath
      ? resolveRelativePath(docPath, path)
      : null

  if (!resolvedPath) return null
  return `${buildLocalFileUrl(vaultId, base, resolvedPath)}${suffix}`
}

export function rewriteDocImageSources(
  container: HTMLElement,
  opts: { docPath?: string | null; vaultId?: string | null; base?: FsBase }
): void {
  const { docPath, vaultId, base } = opts
  if (!vaultId) return
  const images = container.querySelectorAll('img')
  images.forEach((img) => {
    const src = img.getAttribute('src')
    if (!src) return
    const resolved = resolveDocImageSrc({ src, docPath, vaultId, base })
    if (resolved && resolved !== src) {
      img.setAttribute('src', resolved)
    }
  })
}
