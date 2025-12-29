/**
 * 从文件加载实体数据的通用 hook
 *
 * 用于 TopicPool、ThumbnailPool、KanbanPanel 等需要从 MDX/MD 文件加载数据的场景
 */

import { useEffect, useCallback, useRef } from 'react'
import { toast } from 'sonner'
import { fetchFile } from '@/features/docs/api/fs'
import { FS_BASE_KEYS } from '@shared/constants'

export interface EntityFileLoaderOptions<T> {
  /** 项目 ID */
  projectId: string | undefined
  /** 文件路径列表的 ref */
  filesRef: React.MutableRefObject<string[]>
  /** 解析文件内容的函数 */
  parseFile: (path: string, content: string) => T | null
  /** Store 操作：ensure */
  ensure: (projectId: string) => void
  /** Store 操作：setLoading */
  setLoading: (projectId: string, loading: boolean) => void
  /** Store 操作：applyLoaded */
  applyLoaded: (
    projectId: string,
    items: T[],
    options?: { replaceOrder?: boolean }
  ) => void
  /** 加载失败时的错误提示 */
  errorMessage?: string
  /** 是否显示调试日志 */
  debug?: boolean
  /** 实体名称（用于日志） */
  entityName?: string
}

export interface EntityFileLoaderResult {
  /** 加载函数 */
  load: () => Promise<void>
  /** 是否正在加载 */
  isLoading: boolean
}

/**
 * 从文件加载实体数据
 *
 * @example
 * ```tsx
 * const { load, isLoading } = useEntityFileLoader({
 *   projectId,
 *   filesRef: topicFilesRef,
 *   parseFile: parseTopicMDX,
 *   ensure: ensureTopicPool,
 *   setLoading: setTopicPoolLoading,
 *   applyLoaded: applyLoadedTopics,
 *   errorMessage: '加载选题失败',
 *   entityName: 'Topic'
 * })
 * ```
 */
export function useEntityFileLoader<T>({
  projectId,
  filesRef,
  parseFile,
  ensure: _ensure,
  setLoading,
  applyLoaded,
  errorMessage = '加载数据失败',
  debug = false,
  entityName = 'Entity'
}: EntityFileLoaderOptions<T>): EntityFileLoaderResult {
  const isLoadingRef = useRef(false)
  const loadingKeyRef = useRef(0)

  const load = useCallback(async () => {
    if (!projectId || isLoadingRef.current) return

    const logPrefix = `[${entityName}]`
    loadingKeyRef.current += 1

    if (debug) console.log(`${logPrefix} Loading for project:`, projectId)

    isLoadingRef.current = true
    setLoading(projectId, true)

    try {
      const items: T[] = []
      const files = filesRef.current

      if (debug) console.log(`${logPrefix} Found files:`, files)

      // 读取并解析每个文件
      for (const filePath of files) {
        try {
          if (debug) console.log(`${logPrefix} Reading file:`, filePath)

          const { content } = await fetchFile({
            base: FS_BASE_KEYS.RANTNOTE,
            path: filePath,
            vaultId: projectId  // Fix: fetchFile expects vaultId, not projectId
          })

          if (debug) {
            console.log(`${logPrefix} File content:`, {
              file: filePath,
              contentLength: content.length
            })
          }

          const parsed = parseFile(filePath, content)
          if (debug) console.log(`${logPrefix} Parsed:`, parsed)

          if (parsed) {
            items.push(parsed)
          }
        } catch (err) {
          console.error(`${logPrefix} Failed to parse file ${filePath}:`, err)
        }
      }

      if (debug) console.log(`${logPrefix} Total loaded:`, items.length)

      applyLoaded(projectId, items, { replaceOrder: false })
    } catch (error) {
      console.error(`${logPrefix} Failed to load:`, error)
      toast.error(errorMessage)
    } finally {
      isLoadingRef.current = false
      setLoading(projectId, false)
    }
  }, [projectId, filesRef, parseFile, setLoading, applyLoaded, errorMessage, debug, entityName])

  return {
    load,
    isLoading: isLoadingRef.current
  }
}

/**
 * 文件列表变化时自动加载的 hook
 *
 * @example
 * ```tsx
 * useEntityAutoLoad({
 *   projectId,
 *   filesKey,
 *   load,
 *   ensure,
 *   setLoading,
 *   applyLoaded
 * })
 * ```
 */
export interface UseEntityAutoLoadOptions<T = unknown> {
  /** 项目 ID */
  projectId: string | undefined
  /** 文件列表的稳定 key */
  filesKey: string
  /** 加载函数 */
  load: () => Promise<void>
  /** Store 操作：ensure */
  ensure: (projectId: string) => void
  /** Store 操作：setLoading */
  setLoading: (projectId: string, loading: boolean) => void
  /** Store 操作：applyLoaded (用于清空) */
  applyLoaded: (
    projectId: string,
    items: T[],
    options?: { replaceOrder?: boolean }
  ) => void
  /** 是否显示调试日志 */
  debug?: boolean
}

export function useEntityAutoLoad({
  projectId,
  filesKey,
  load,
  ensure,
  setLoading,
  applyLoaded,
  debug = false
}: UseEntityAutoLoadOptions): void {
  useEffect(() => {
    if (!projectId) return

    ensure(projectId)

    if (!filesKey) {
      if (debug) console.log('[useEntityAutoLoad] No files, clearing')
      applyLoaded(projectId, [], { replaceOrder: false })
      setLoading(projectId, false)
      return
    }

    if (debug) console.log('[useEntityAutoLoad] Files changed, loading')
    void load()
  }, [projectId, filesKey, load, ensure, setLoading, applyLoaded, debug])
}
