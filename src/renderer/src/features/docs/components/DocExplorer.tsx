import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import {
  Copy,
  FileCode,
  FileText,
  FilePlus,
  FolderPlus,
  Image,
  LayoutDashboard,
  ListTree,
  MessageSquare,
  Music,
  PanelsTopLeft,
  Pencil,
  PencilLine,
  Search,
  Trash2,
  Video,
  X
} from 'lucide-react'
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
import { ContentPreview } from '@/components/ContentPreview'
import {
  fetchFile,
  saveFile,
  createFile,
  renameFile,
  removeFile,
  removeDir,
  moveFile
} from '@/features/docs/api/fsApi'
import { useFsTreeQuery } from '@/features/docs/api/docsHooks'
import { buildLocalFileUrl, rewriteDocImageSources } from '@/features/docs/utils/docAssets'
import { usePreviewDocument } from '@/features/preview'
import { cn } from '@/lib/utils'
import type { DocMeta, FsTreeNode } from '@/types'
import { FileDisplayType } from '@/types'
import type { FsBase } from '@shared/constants'
import { DEFAULT_FS_BASE, FS_BASE_KEYS } from '@shared/constants'
import { getFileDisplayType } from '@shared/utils/fileType'
import { useMarkdownLinkHandler } from '@/hooks/useMarkdownLinkHandler'

import { FILE_TREE_DEPTH } from '../constants'
import { useDocsStore, useUIStore } from '@renderer/store'
import { useDocContent, useDocsTreeAutoRefetch, useDocsWatcher } from '@/hooks'
import { getFileName } from '@shared/utils/path'

/** 根据文件类型返回对应的图标 */
function getFileIcon(filePath: string): React.ReactNode {
  const type = getFileDisplayType(filePath)
  const iconClass = 'size-4'

  switch (type) {
    case FileDisplayType.MARKDOWN:
      return <FileText className={iconClass} />
    case FileDisplayType.CANVAS:
      return <LayoutDashboard className={iconClass} />
    case FileDisplayType.EXCALIDRAW:
      return <Pencil className={iconClass} />
    case FileDisplayType.IMAGE:
      return <Image className={iconClass} />
    case FileDisplayType.VIDEO:
      return <Video className={iconClass} />
    case FileDisplayType.AUDIO:
      return <Music className={iconClass} />
    case FileDisplayType.PDF:
      return <FileText className={iconClass} />
    case FileDisplayType.TEXT:
      return <FileCode className={iconClass} />
    default:
      return undefined // 使用默认 FileIcon
  }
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
  const [searchQuery, setSearchQuery] = useState('')

  // 从 uiStore 获取持久化的 selectedDocPath
  const persistedDocPath = useUIStore(
    (state) => (vaultId ? state.projects[vaultId]?.selectedDocPath : null) ?? null
  )

  const {
    doc,
    content,
    toc,
    previewRef,
    onDocChange: setPreviewDoc,
    setDoc: updatePreviewDoc,
    onTocClick: handlePreviewTocClick,
    onContainerRendered
  } = usePreviewDocument()

  const initialDocOpenedRef = useRef(false)
  const treeBaseRef = useRef<FsBase>(DEFAULT_FS_BASE)
  const docBaseRef = useRef<FsBase>(DEFAULT_FS_BASE)

  // Canvas 编辑状态
  const [canvasDirty, setCanvasDirty] = useState(false)
  const canvasPendingContentRef = useRef<string | null>(null)
  const canvasSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useDocsWatcher(vaultId)
  const setInitialDocContent = useDocsStore((state) => state.setInitialContent)
  const markDirty = useDocsStore((state) => state.markDirty)
  const clearDirty = useDocsStore((state) => state.clearDirty)
  const getDirtyPaths = useDocsStore((state) => state.getDirtyPaths)
  const dirtyPaths = getDirtyPaths(vaultId)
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

  const openPath = useCallback(
    async (p: string, base?: FsBase) => {
      if (!vaultId) return
      setSelectedPath(p)
      const effectiveBase = base ?? treeBaseRef.current
      docBaseRef.current = effectiveBase

      // For binary files (images, PDF, video, audio), use local-file protocol URL directly
      const displayType = getFileDisplayType(p)
      if (
        displayType === FileDisplayType.IMAGE ||
        displayType === FileDisplayType.PDF ||
        displayType === FileDisplayType.VIDEO ||
        displayType === FileDisplayType.AUDIO
      ) {
        const fileUrl = buildLocalFileUrl(vaultId, effectiveBase, p)
        const d: DocMeta = {
          path: p,
          content: fileUrl,
          title: getFileName(p),
          displayType
        }
        setPreviewDoc(d)
        return
      }

      try {
        const file = await fetchFile({ base: effectiveBase, path: p })
        const d: DocMeta = {
          path: file.path,
          content: file.content,
          title: getFileName(file.path),
          displayType: getFileDisplayType(file.path)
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
  const handlePreviewLinkClick = useMarkdownLinkHandler({
    currentDocPath: doc?.path,
    onNavigate: (path) => void openPath(path)
  })

  // 渲染完成后重写图片路径
  const handleRendered = useCallback(
    (container: HTMLDivElement) => {
      if (doc?.path && vaultId) {
        rewriteDocImageSources(container, {
          docPath: doc.path,
          vaultId,
          base: docBaseRef.current
        })
      }
      onContainerRendered(container)
    },
    [doc?.path, vaultId, onContainerRendered]
  )

  // Canvas 内容变更处理（debounce 自动保存）
  const handleCanvasContentChange = useCallback(
    (newContent: string) => {
      canvasPendingContentRef.current = newContent

      // 清除之前的定时器
      if (canvasSaveTimerRef.current) {
        clearTimeout(canvasSaveTimerRef.current)
      }

      // 1秒后自动保存
      canvasSaveTimerRef.current = setTimeout(async () => {
        if (!doc?.path || !canvasPendingContentRef.current) return

        try {
          await saveFile({
            base: docBaseRef.current,
            path: doc.path,
            content: canvasPendingContentRef.current
          })
          setCanvasDirty(false)
          canvasPendingContentRef.current = null
          toast.success('Canvas 已保存')
        } catch (err) {
          console.error('[DocExplorer] Canvas 保存失败:', err)
          toast.error('Canvas 保存失败')
        }
      }, 1000)
    },
    [doc?.path]
  )

  // Canvas dirty 状态变更处理
  const handleCanvasDirtyChange = useCallback(
    (dirty: boolean) => {
      setCanvasDirty(dirty)
      // 同步到全局 dirty 状态
      if (doc?.path) {
        if (dirty) {
          markDirty(vaultId, doc.path)
        } else {
          clearDirty(vaultId, doc.path)
        }
      }
    },
    [vaultId, doc?.path, markDirty, clearDirty]
  )

  // 组件卸载时清理定时器
  useEffect(() => {
    return () => {
      if (canvasSaveTimerRef.current) {
        clearTimeout(canvasSaveTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    if (!vaultId) return
    if (docsTree.isSuccess && docsTree.data) {
      const node = docsTree.data as FsTreeNode
      treeBaseRef.current = FS_BASE_KEYS.VAULT_ROOT
      setRoot(node)
      if (!initialDocOpenedRef.current) {
        // 优先使用持久化的路径，否则使用第一个文件
        const pathToOpen = persistedDocPath || findFirstFilePath(node)
        if (pathToOpen) {
          initialDocOpenedRef.current = true
          void openPath(pathToOpen, FS_BASE_KEYS.VAULT_ROOT)
        }
      }
      return
    }
    // 发生错误时，仅提示一次，不再回退
    if (docsTree.isError) {
      const msg = docsTree.error instanceof Error ? docsTree.error.message : 'Failed to load files'
      toast.error(msg)
    }
  }, [
    docsTree.isSuccess,
    docsTree.isError,
    docsTree.data,
    docsTree.error,
    vaultId,
    openPath,
    findFirstFilePath,
    persistedDocPath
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
    onDocChange?.(doc)
  }, [doc, onDocChange])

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

  // 删除文件
  const handleDeleteFile = useCallback(
    async (filePath: string) => {
      if (!confirm(`确定要删除 "${filePath}" 吗？此操作不可撤销。`)) {
        return
      }
      try {
        await removeFile({ base: treeBaseRef.current, path: filePath })
        toast.success('文件已删除')
        // 刷新文件树
        void docsTree.refetch()
      } catch (err) {
        console.error('[DocExplorer] 删除文件失败:', err)
        toast.error('删除失败')
      }
    },
    [docsTree]
  )

  // 删除目录
  const handleDeleteDir = useCallback(
    async (dirPath: string) => {
      if (!confirm(`确定要删除目录 "${dirPath}" 及其所有内容吗？此操作不可撤销。`)) {
        return
      }
      try {
        await removeDir({ base: treeBaseRef.current, path: dirPath })
        toast.success('目录已删除')
        void docsTree.refetch()
      } catch (err) {
        console.error('[DocExplorer] 删除目录失败:', err)
        toast.error('删除失败')
      }
    },
    [docsTree]
  )

  // 重命名文件/目录
  const handleRename = useCallback(
    async (oldPath: string) => {
      const fileName = oldPath.split('/').pop() || oldPath
      const newName = prompt('输入新名称:', fileName)
      if (!newName || newName === fileName) return

      const parentDir = oldPath.includes('/') ? oldPath.substring(0, oldPath.lastIndexOf('/')) : ''
      const newPath = parentDir ? `${parentDir}/${newName}` : newName

      try {
        await renameFile({ base: treeBaseRef.current, oldPath, newPath })
        toast.success('重命名成功')
        void docsTree.refetch()
      } catch (err) {
        console.error('[DocExplorer] 重命名失败:', err)
        toast.error('重命名失败')
      }
    },
    [docsTree]
  )

  // 新建文件
  const handleCreateFile = useCallback(
    async (parentDir: string) => {
      const fileName = prompt('输入文件名:', 'new-file.md')
      if (!fileName) return

      const filePath = parentDir ? `${parentDir}/${fileName}` : fileName

      try {
        await createFile({ base: treeBaseRef.current, path: filePath, isDir: false })
        toast.success('文件已创建')
        void docsTree.refetch()
        // 打开新创建的文件
        void openPath(filePath)
      } catch (err) {
        console.error('[DocExplorer] 创建文件失败:', err)
        toast.error('创建失败')
      }
    },
    [docsTree, openPath]
  )

  // 新建目录
  const handleCreateDir = useCallback(
    async (parentDir: string) => {
      const dirName = prompt('输入目录名:', 'new-folder')
      if (!dirName) return

      const dirPath = parentDir ? `${parentDir}/${dirName}` : dirName

      try {
        await createFile({ base: treeBaseRef.current, path: dirPath, isDir: true })
        toast.success('目录已创建')
        void docsTree.refetch()
      } catch (err) {
        console.error('[DocExplorer] 创建目录失败:', err)
        toast.error('创建失败')
      }
    },
    [docsTree]
  )

  // 拖放移动文件/目录
  const handleDrop = useCallback(
    async (draggedId: string, targetFolderId: string) => {
      // 不能移动到自身
      if (draggedId === targetFolderId) return
      // 不能移动到自己的子目录
      if (targetFolderId.startsWith(draggedId + '/')) {
        toast.error('不能将目录移动到自身的子目录中')
        return
      }

      try {
        await moveFile({ base: treeBaseRef.current, from: draggedId, toDir: targetFolderId })
        toast.success('移动成功')
        void docsTree.refetch()
      } catch (err) {
        console.error('[DocExplorer] 移动失败:', err)
        toast.error(err instanceof Error ? err.message : '移动失败')
      }
    },
    [docsTree]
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
        <ContextMenuSeparator />
        <ContextMenuItem onClick={() => void handleRename(filePath)}>
          <PencilLine className="h-4 w-4" />
          重命名
        </ContextMenuItem>
        <ContextMenuItem
          onClick={() => void handleDeleteFile(filePath)}
          className="text-destructive focus:text-destructive"
        >
          <Trash2 className="h-4 w-4" />
          删除
        </ContextMenuItem>
      </ContextMenuContent>
    ),
    [openPath, handleChatWith, handleCopyPath, handleRename, handleDeleteFile]
  )

  // 渲染目录的右键菜单
  const renderFolderContextMenu = useCallback(
    (dirPath: string): React.ReactNode => (
      <ContextMenuContent className="w-48">
        <ContextMenuItem onClick={() => void handleCreateFile(dirPath)}>
          <FilePlus className="h-4 w-4" />
          新建文件
        </ContextMenuItem>
        <ContextMenuItem onClick={() => void handleCreateDir(dirPath)}>
          <FolderPlus className="h-4 w-4" />
          新建目录
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem onClick={() => void handleCopyPath(dirPath)}>
          <Copy className="h-4 w-4" />
          复制路径
        </ContextMenuItem>
        <ContextMenuItem onClick={() => void handleRename(dirPath)}>
          <PencilLine className="h-4 w-4" />
          重命名
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem
          onClick={() => void handleDeleteDir(dirPath)}
          className="text-destructive focus:text-destructive"
        >
          <Trash2 className="h-4 w-4" />
          删除目录
        </ContextMenuItem>
      </ContextMenuContent>
    ),
    [handleCreateFile, handleCreateDir, handleCopyPath, handleRename, handleDeleteDir]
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

  // 过滤树节点（保留匹配节点及其父目录）
  const filteredTreeElements = useMemo(() => {
    if (!searchQuery.trim()) return treeElements

    const query = searchQuery.toLowerCase()

    function filterNode(node: TreeViewElement): TreeViewElement | null {
      // 检查当前节点是否匹配
      const nameMatches = node.name.toLowerCase().includes(query)

      // 递归过滤子节点
      const filteredChildren = node.children
        ?.map(filterNode)
        .filter((child): child is TreeViewElement => child !== null)

      // 如果有匹配的子节点，保留此节点
      if (filteredChildren && filteredChildren.length > 0) {
        return { ...node, children: filteredChildren }
      }

      // 如果当前节点匹配，保留它
      if (nameMatches) {
        return { ...node, children: [] }
      }

      return null
    }

    return treeElements.map(filterNode).filter((node): node is TreeViewElement => node !== null)
  }, [treeElements, searchQuery])

  // 递归渲染树节点
  const renderTreeNode = useCallback(
    (node: TreeViewElement): React.ReactNode => {
      const hasChildren = node.children && node.children.length > 0

      if (hasChildren && node.children) {
        return (
          <TreeFolder
            key={node.id}
            value={node.id}
            element={node.name}
            folderContextMenu={renderFolderContextMenu(node.id)}
          >
            {node.children.map(renderTreeNode)}
          </TreeFolder>
        )
      }

      return (
        <TreeFile
          key={node.id}
          value={node.id}
          fileContextMenu={renderFileContextMenu(node.id)}
          fileIcon={getFileIcon(node.id)}
          isDirty={dirtyPaths.has(node.id)}
        >
          {node.name}
        </TreeFile>
      )
    },
    [renderFileContextMenu, renderFolderContextMenu, dirtyPaths]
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

    if (filteredTreeElements.length === 0) {
      return (
        <p className="text-xs text-muted-foreground">
          {searchQuery ? '没有找到匹配的文件' : 'No files to display.'}
        </p>
      )
    }

    // 搜索时自动展开所有匹配的目录
    const expandedItems = searchQuery.trim()
      ? getAllFolderIds(filteredTreeElements)
      : [filteredTreeElements[0]?.id]

    return (
      <Tree
        elements={filteredTreeElements}
        className="h-full focus:outline-none"
        initialExpandedItems={expandedItems}
        onFileOpen={(id) => void openPath(id)}
        onFileDrop={handleDrop}
      >
        {filteredTreeElements.map(renderTreeNode)}
      </Tree>
    )
  }

  // 获取所有目录 ID（用于搜索时展开）
  function getAllFolderIds(nodes: TreeViewElement[]): string[] {
    const ids: string[] = []
    function collect(node: TreeViewElement) {
      if (node.children && node.children.length > 0) {
        ids.push(node.id)
        node.children.forEach(collect)
      }
    }
    nodes.forEach(collect)
    return ids
  }

  const treeCard = (
    <Card className="flex h-full min-h-0 flex-col rounded-none border-0 p-3 shadow-none">
      <div className="mb-2 flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <ListTree className="h-3.5 w-3.5" />
        {treeTitle}
      </div>
      {/* 搜索框 */}
      <div className="relative mb-2">
        <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          placeholder="搜索文件..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="h-7 w-full rounded-md border border-input bg-background pl-7 pr-7 text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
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

    // content 来自 usePreviewDocument，对于 Markdown 会做额外处理
    // 对于其他类型直接使用 doc.content
    const previewContent = content || doc.content || ''

    if (!previewContent) {
      return null
    }

    const isCanvas = doc.displayType === FileDisplayType.CANVAS
    const isExcalidraw = doc.displayType === FileDisplayType.EXCALIDRAW
    const isVisualEditable = isCanvas || isExcalidraw

    return (
      <ContentPreview
        ref={previewRef}
        path={doc.path}
        content={previewContent}
        displayType={doc.displayType}
        onLinkClick={handlePreviewLinkClick}
        onRendered={handleRendered}
        canvasEditable={isVisualEditable}
        onCanvasContentChange={isVisualEditable ? handleCanvasContentChange : undefined}
        onCanvasDirtyChange={isVisualEditable ? handleCanvasDirtyChange : undefined}
      />
    )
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
              {canvasDirty && (
                <span className="text-xs text-orange-500" title="有未保存的更改">
                  ●
                </span>
              )}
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
