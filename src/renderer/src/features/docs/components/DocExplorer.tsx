import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { Copy, FileText, ListTree, MessageSquare, PanelsTopLeft } from 'lucide-react'
import { Panel, Group, Separator } from 'react-resizable-panels'
import { toast } from 'sonner'

import { useVault } from '@/app/providers'
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator
} from '@/components/ui/context-menu'
import {
  File as TreeFile,
  Folder as TreeFolder,
  Tree,
  type TreeViewElement
} from '@/components/ui/file-tree'
import { Card } from '@/components/ui/card'
import { fetchFile } from '@/features/docs/api/fsApi'
import { useFsTreeQuery } from '@/features/docs/api/docsHooks'
import { buildLocalFileUrl, rewriteDocImageSources } from '@/features/docs/utils/docAssets'
import { usePreviewDocument } from '@/features/preview'
import { cn } from '@/lib/utils'
import type { DocMeta, FsTreeNode } from '@/types'
import type { FsBase } from '@shared/constants'
import { DEFAULT_FS_BASE, FS_BASE_KEYS } from '@shared/constants'

import { FILE_TREE_DEPTH } from '../constants'
import { useDocsStore } from '@renderer/store'
import { useDocContent, useDocsTreeAutoRefetch, useDocsWatcher } from '@/hooks'

const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.ico', '.bmp'])

function isImagePath(filePath: string): boolean {
  const ext = filePath.slice(filePath.lastIndexOf('.')).toLowerCase()
  return IMAGE_EXTENSIONS.has(ext)
}

interface ExplorerProps {
  showPreview?: boolean
  treeTitle?: ReactNode
  onDocChange?: (doc: DocMeta | null) => void
  /** 右键"聊聊"文件时的回调，传入文件路径 */
  onChatWithFile?: (filePath: string) => void
}

export default function DocExplorer({
  showPreview = true,
  treeTitle = 'Files',
  onDocChange,
  onChatWithFile
}: ExplorerProps) {
  const { vaultId } = useVault()
  const [root, setRoot] = useState<FsTreeNode | null>(null)
  const [loading] = useState(false)
  const [, setSelectedPath] = useState<string>('')
  const [tocOpen, setTocOpen] = useState(false)

  const {
    doc,
    html: renderedHtml,
    rendering,
    toc,
    previewRef,
    onDocChange: setPreviewDoc,
    setDoc: updatePreviewDoc,
    onTocClick: handlePreviewTocClick
  } = usePreviewDocument()

  const initialDocOpenedRef = useRef(false)
  const treeBaseRef = useRef<FsBase>(DEFAULT_FS_BASE)
  const docBaseRef = useRef<FsBase>(DEFAULT_FS_BASE)

  // [DOCPANEL-LOG] 项目 ID 获取
  console.log('[DOCPANEL] vaultId:', vaultId)

  useDocsWatcher(vaultId)
  const setInitialDocContent = useDocsStore((state) => state.setInitialContent)
  const liveDocEntry = useDocContent(vaultId, doc?.path)

  // 使用整个 vault 作为文件树根目录
  const docsTree = useFsTreeQuery({
    base: FS_BASE_KEYS.VAULT_ROOT,
    depth: FILE_TREE_DEPTH,
    vaultId,
    enabled: !!vaultId
  })

  function resetInitialDocFlag() {
    initialDocOpenedRef.current = false
  }

  const findFirstFilePath = useCallback((node: FsTreeNode | null): string | null => {
    if (!node) return null

    if (!node.dir) {
      return node.path || node.name || null
    }

    const children = node.children ?? []
    for (const child of children) {
      if (!child) continue
      if (child.dir) {
        const nested = findFirstFilePath(child)
        if (nested) return nested
      } else if (child.path || child.name) {
        return child.path || child.name || null
      }
    }

    return null
  }, [])

  // 基于 docs watcher 自动触发文件树失效/刷新
  useDocsTreeAutoRefetch(vaultId, FILE_TREE_DEPTH)

  // [DOCPANEL-LOG] 文件树查询状态变化
  console.log('[DOCPANEL] 文件树查询状态:', {
    status: docsTree.status,
    isSuccess: docsTree.isSuccess,
    isError: docsTree.isError,
    isLoading: docsTree.isLoading,
    hasData: !!docsTree.data,
    error: docsTree.error
  })

  const openPath = useCallback(
    async (p: string, base?: FsBase) => {
      if (!vaultId) return
      console.log('[DOCPANEL] 打开文件:', { path: p, base, vaultId })
      setSelectedPath(p)
      const effectiveBase = base ?? treeBaseRef.current
      docBaseRef.current = effectiveBase

      // For images, use local-file protocol URL directly
      if (isImagePath(p)) {
        const imageUrl = buildLocalFileUrl(vaultId, effectiveBase, p)
        console.log('[DOCPANEL] 图片文件，使用协议 URL:', imageUrl)
        const d: DocMeta = {
          path: p,
          content: imageUrl,
          title: p.split('/').pop(),
          mimeType: 'image/*'
        }
        setPreviewDoc(d)
        return
      }

      try {
        const file = await fetchFile({ base: effectiveBase, path: p, vaultId })
        console.log('[DOCPANEL] 文件加载成功:', {
          path: file.path,
          contentLength: file.content?.length,
          hasContent: !!file.content
        })
        const d: DocMeta = {
          path: file.path,
          content: file.content,
          title: file.path.split('/').pop()
        }
        setPreviewDoc(d)
        setInitialDocContent(vaultId, d.path, d.content ?? '')
      } catch (err) {
        console.error('[DOCPANEL] 文件加载失败:', err)
        setPreviewDoc({ path: p, content: '(failed to load file)' })
      }
    },
    [vaultId, setInitialDocContent, setPreviewDoc]
  )

  // 处理预览区链接点击
  const handlePreviewLinkClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement
      const anchor = target.closest('a')
      if (!anchor) return

      const href = anchor.getAttribute('href')
      if (!href) return

      // 处理锚点链接（页内跳转）
      if (href.startsWith('#')) {
        e.preventDefault()
        const id = href.slice(1)
        const el = document.getElementById(id)
        el?.scrollIntoView({ behavior: 'smooth' })
        return
      }

      // 处理相对路径的 .md 文件链接
      const isRelativeMdLink =
        href.endsWith('.md') && !href.startsWith('http://') && !href.startsWith('https://')
      if (isRelativeMdLink) {
        e.preventDefault()
        if (!doc?.path) return

        // 解析相对路径
        const basePath = doc.path.split('/').slice(0, -1).join('/')
        const parts = href.split('/')
        const resolvedParts = basePath ? basePath.split('/') : []

        for (const part of parts) {
          if (part === '..') {
            resolvedParts.pop()
          } else if (part !== '.') {
            resolvedParts.push(part)
          }
        }

        const resolvedPath = resolvedParts.join('/')
        void openPath(resolvedPath)
        return
      }

      // 外部链接在新窗口打开
      if (href.startsWith('http://') || href.startsWith('https://')) {
        e.preventDefault()
        window.open(href, '_blank', 'noopener,noreferrer')
      }
    },
    [doc?.path, openPath]
  )

  useEffect(() => {
    if (!vaultId) return
    if (docsTree.isSuccess && docsTree.data) {
      const node = docsTree.data as FsTreeNode
      treeBaseRef.current = FS_BASE_KEYS.VAULT_ROOT
      setRoot(node)
      console.log('[DOCPANEL] 文件树加载成功, 设置根节点:', {
        name: node.name,
        path: node.path,
        dir: node.dir,
        childrenCount: node.children?.length || 0
      })
      if (!initialDocOpenedRef.current) {
        const firstPath = findFirstFilePath(node)
        console.log('[DOCPANEL] 查找首个文件:', { firstPath })
        if (firstPath) {
          initialDocOpenedRef.current = true
          void openPath(firstPath, FS_BASE_KEYS.VAULT_ROOT)
        } else {
          console.warn('[DOCPANEL] 未找到任何文件!')
        }
      }
      return
    }
    // 发生错误时，仅提示一次，不再回退
    if (docsTree.isError) {
      const msg = docsTree.error instanceof Error ? docsTree.error.message : 'Failed to load files'
      console.error('[DOCPANEL] 文件树加载失败:', msg)
      toast.error(msg)
    }
  }, [
    docsTree.isSuccess,
    docsTree.isError,
    docsTree.data,
    docsTree.error,
    vaultId,
    openPath,
    findFirstFilePath
  ])
  useEffect(() => () => resetInitialDocFlag(), [vaultId])

  // 避免父子之间因回调标识变化造成的重复通知/渲染环（尤其在父级基于该回调更新本地状态时）。
  // 仅当文档的 path 或 content 实际发生变化时才触发通知。
  const lastNotifiedRef = useRef<{ path: string | null; content?: string } | null>(null)
  useEffect(() => {
    const sig = doc ? { path: doc.path ?? null, content: doc.content } : { path: null }
    const prev = lastNotifiedRef.current
    const samePath = prev?.path === sig.path
    const sameContent = prev?.content === sig.content
    if (samePath && sameContent) return
    lastNotifiedRef.current = sig
    console.log('[DOCPANEL] 文档变更:', {
      path: sig.path,
      hasContent: !!sig.content,
      contentLength: sig.content?.length || 0,
      rendering
    })
    onDocChange?.(doc)
  }, [doc, onDocChange, rendering])

  useEffect(() => {
    if (!doc?.path || typeof liveDocEntry?.content !== 'string') {
      return
    }
    updatePreviewDoc(
      (prev) => {
        if (!prev || prev.path !== doc.path || prev.content === liveDocEntry.content) {
          return prev
        }
        return { ...prev, content: liveDocEntry.content }
      },
      { notifyPath: false }
    )
  }, [doc?.path, liveDocEntry?.content, updatePreviewDoc])

  // [DOCPANEL-LOG] 渲染完成追踪
  useEffect(() => {
    if (!rendering && renderedHtml && doc?.path) {
      console.log('[DOCPANEL] 预览渲染完成:', {
        path: doc.path,
        htmlLength: renderedHtml.length,
        tocCount: toc.length
      })

      if (previewRef.current && vaultId) {
        rewriteDocImageSources(previewRef.current, {
          docPath: doc.path,
          vaultId,
          base: docBaseRef.current
        })
      }
    }
  }, [rendering, renderedHtml, doc?.path, toc.length, vaultId, previewRef.current])

  const decoratedRoot = useMemo(() => root, [root])

  // 复制文件路径
  const handleCopyPath = useCallback(async (filePath: string) => {
    try {
      await navigator.clipboard.writeText(filePath)
      toast.success('已复制路径')
    } catch {
      toast.error('复制失败')
    }
  }, [])

  // 聊聊这个文件
  const handleChatWith = useCallback(
    (filePath: string) => {
      if (onChatWithFile) {
        onChatWithFile(filePath)
      } else {
        toast.info(`${filePath}`, { description: '可以在聊天输入框中引用此文件' })
      }
    },
    [onChatWithFile]
  )

  // 渲染文件的右键菜单
  const renderFileContextMenu = useCallback(
    (filePath: string): React.ReactNode => (
      <ContextMenuContent className="w-48">
        <ContextMenuItem onClick={() => void openPath(filePath)}>
          <FileText className="h-4 w-4" />
          打开预览
        </ContextMenuItem>
        <ContextMenuItem onClick={() => handleChatWith(filePath)}>
          <MessageSquare className="h-4 w-4" />
          聊聊这个文件
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem onClick={() => void handleCopyPath(filePath)}>
          <Copy className="h-4 w-4" />
          复制路径
        </ContextMenuItem>
      </ContextMenuContent>
    ),
    [openPath, handleChatWith, handleCopyPath]
  )

  const treeElements: TreeViewElement[] = useMemo(() => {
    if (!decoratedRoot) return []

    function toElements(node: FsTreeNode): TreeViewElement {
      return {
        id: node.path || node.name,
        name: node.name || node.path || '',
        isSelectable: !node.dir,
        children: (node.children || []).map(toElements)
      }
    }

    return [toElements(decoratedRoot)]
  }, [decoratedRoot])

  // 递归渲染树节点
  const renderTreeNode = useCallback(
    (node: TreeViewElement): React.ReactNode => {
      const hasChildren = node.children && node.children.length > 0

      if (hasChildren && node.children) {
        return (
          <TreeFolder key={node.id} value={node.id} element={node.name}>
            {node.children.map(renderTreeNode)}
          </TreeFolder>
        )
      }

      return (
        <TreeFile
          key={node.id}
          value={node.id}
          onClick={() => void openPath(node.id)}
          fileContextMenu={renderFileContextMenu(node.id)}
        >
          {node.name}
        </TreeFile>
      )
    },
    [openPath, renderFileContextMenu]
  )

  function renderTreeContent(): React.ReactNode {
    if (loading) {
      return (
        <div className="flex h-full items-center justify-center">
          <PanelsTopLeft className="h-5 w-5 animate-pulse text-muted-foreground" />
        </div>
      )
    }

    if (!decoratedRoot) {
      return <p className="text-xs text-muted-foreground">No files to display.</p>
    }

    if (treeElements.length === 0) {
      return <p className="text-xs text-muted-foreground">No files to display.</p>
    }

    return (
      <Tree elements={treeElements} className="h-full" initialExpandedItems={[treeElements[0]?.id]}>
        {treeElements.map(renderTreeNode)}
      </Tree>
    )
  }

  const treeCard = (
    <Card className="flex h-full min-h-0 flex-col rounded-none border-0 p-3 shadow-none">
      <div className="mb-2 flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <ListTree className="h-3.5 w-3.5" />
        {treeTitle}
      </div>
      <div className="flex-1 overflow-hidden">{renderTreeContent()}</div>
    </Card>
  )

  if (!showPreview) {
    return treeCard
  }

  function renderPreviewContent(): React.ReactNode {
    if (!doc) {
      return <p className="text-sm text-muted-foreground">Select a file on the left to preview.</p>
    }

    const isImage = doc.mimeType?.startsWith('image/')
    if (isImage && doc.content) {
      return (
        <div className="flex h-full items-center justify-center p-4">
          <img
            src={doc.content}
            alt={doc.title ?? doc.path}
            className="max-h-full max-w-full object-contain"
          />
        </div>
      )
    }

    if (rendering) {
      return (
        <div className="absolute inset-0 flex items-center justify-center bg-background/80 text-xs text-muted-foreground">
          Rendering preview...
        </div>
      )
    }

    if (renderedHtml) {
      return (
        <div
          className="markdown-body [&_a]:text-primary [&_a]:underline [&_a:hover]:text-primary/80"
          ref={previewRef}
          role="presentation"
          tabIndex={0}
          dangerouslySetInnerHTML={{ __html: renderedHtml }}
          onClick={handlePreviewLinkClick}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              event.currentTarget.click()
            }
          }}
        />
      )
    }

    return null
  }

  function getTocItemClassName(level: number): string {
    const baseClass = 'w-full rounded px-1.5 py-0.5 text-left hover:bg-accent/30'
    switch (level) {
      case 1:
        return cn(baseClass, 'font-semibold')
      case 2:
        return cn(baseClass, 'pl-3')
      case 3:
        return cn(baseClass, 'pl-5 opacity-75')
      default:
        return baseClass
    }
  }

  return (
    <Group orientation="horizontal" className="flex h-full min-h-0 flex-1">
      <Panel defaultSize={40} minSize={20} maxSize={60} className="min-w-[260px]">
        {treeCard}
      </Panel>
      <Separator className="w-px bg-border/70 hover:bg-primary/50 data-[separator-active]:bg-primary" />
      <Panel defaultSize={65} minSize={30}>
        <Card className="relative flex h-full min-w-0 flex-1 flex-col rounded-none border-0 shadow-none">
          <div className="flex items-center gap-2 px-3 pb-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="text-sm font-semibold">Preview</span>
              {doc?.path && (
                <span className="truncate text-xs text-muted-foreground">{doc.path}</span>
              )}
            </div>
            {toc.length > 0 && (
              <button
                type="button"
                onClick={() => setTocOpen((v) => !v)}
                className="ml-auto inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent/40"
              >
                <ListTree className="h-4 w-4" />
                <span className="sr-only">Toggle table of contents</span>
              </button>
            )}
          </div>
          <div className="relative flex-1 min-h-0 overflow-auto pr-2 text-sm">
            {renderPreviewContent()}
          </div>
          {tocOpen && toc.length > 0 && (
            <div className="absolute right-3 top-10 z-20 max-h-64 min-w-[180px] max-w-[260px] overflow-y-auto rounded-md border border-border/70 bg-popover px-2 py-2 text-xs text-popover-foreground shadow-md">
              <div className="mb-1 text-[11px] font-semibold text-muted-foreground">目录</div>
              <div className="flex flex-col gap-0.5">
                {toc.map((item) => (
                  <button
                    key={`${item.level}-${item.index}-${item.text}`}
                    type="button"
                    onClick={() => handlePreviewTocClick(item.index)}
                    className={getTocItemClassName(item.level)}
                  >
                    {item.text}
                  </button>
                ))}
              </div>
            </div>
          )}
        </Card>
      </Panel>
    </Group>
  )
}
