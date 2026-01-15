import React, {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react'
import * as AccordionPrimitive from '@radix-ui/react-accordion'
import { FileIcon, FolderIcon, FolderOpenIcon } from 'lucide-react'

import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { ContextMenu, ContextMenuTrigger } from '@/components/ui/context-menu'

type TreeViewElement = {
  id: string
  name: string
  isSelectable?: boolean
  children?: TreeViewElement[]
}

type TreeContextProps = {
  selectedId: string | undefined
  expandedItems: string[] | undefined
  indicator: boolean
  selectItem: (id: string) => void
  setExpandedItems?: React.Dispatch<React.SetStateAction<string[] | undefined>>
  openIcon?: React.ReactNode
  closeIcon?: React.ReactNode
  direction: 'rtl' | 'ltr'
  // 键盘导航相关
  focusedId: string | undefined
  setFocusedId: (id: string | undefined) => void
  elements?: TreeViewElement[]
  onFileOpen?: (id: string) => void
  // 拖放相关
  onDrop?: (draggedId: string, targetFolderId: string) => void
}

const TreeContext = createContext<TreeContextProps | null>(null)

const useTree = () => {
  const context = useContext(TreeContext)
  if (!context) {
    throw new Error('useTree must be used within a TreeProvider')
  }
  return context
}

type Direction = 'rtl' | 'ltr' | undefined

type TreeViewProps = {
  initialSelectedId?: string
  indicator?: boolean
  elements?: TreeViewElement[]
  initialExpandedItems?: string[]
  openIcon?: React.ReactNode
  closeIcon?: React.ReactNode
  /** 打开文件的回调（Enter 键或双击） */
  onFileOpen?: (id: string) => void
  /** 拖放回调（拖动项 ID, 目标目录 ID） */
  onFileDrop?: (draggedId: string, targetFolderId: string) => void
} & Omit<React.HTMLAttributes<HTMLDivElement>, 'onDrop'>

const Tree = forwardRef<HTMLDivElement, TreeViewProps>(
  (
    {
      className,
      elements,
      initialSelectedId,
      initialExpandedItems,
      children,
      indicator = true,
      openIcon,
      closeIcon,
      dir,
      onFileOpen,
      onFileDrop,
      ...props
    },
    ref
  ) => {
    const [selectedId, setSelectedId] = useState<string | undefined>(initialSelectedId)
    const [expandedItems, setExpandedItems] = useState<string[] | undefined>(initialExpandedItems)
    const [focusedId, setFocusedId] = useState<string | undefined>(undefined)
    const containerRef = useRef<HTMLDivElement>(null)

    const selectItem = useCallback((id: string) => {
      setSelectedId(id)
    }, [])

    // 扁平化可见节点列表（用于键盘导航）
    const flattenedNodes = useMemo(() => {
      if (!elements) return []
      const result: { id: string; isFolder: boolean; parentId?: string }[] = []

      const traverse = (nodes: TreeViewElement[], parentId?: string) => {
        for (const node of nodes) {
          const isFolder = !!(node.children && node.children.length > 0)
          result.push({ id: node.id, isFolder, parentId })

          // 只遍历已展开的文件夹的子节点
          if (isFolder && expandedItems?.includes(node.id) && node.children) {
            traverse(node.children, node.id)
          }
        }
      }

      traverse(elements)
      return result
    }, [elements, expandedItems])

    // 查找节点的父节点 ID
    const findParentId = useCallback(
      (nodeId: string): string | undefined => {
        const node = flattenedNodes.find((n) => n.id === nodeId)
        return node?.parentId
      },
      [flattenedNodes]
    )

    // 查找节点是否是文件夹
    const isFolder = useCallback(
      (nodeId: string): boolean => {
        const node = flattenedNodes.find((n) => n.id === nodeId)
        return node?.isFolder ?? false
      },
      [flattenedNodes]
    )

    // 键盘导航处理
    const handleKeyDown = useCallback(
      (e: React.KeyboardEvent) => {
        if (flattenedNodes.length === 0) return

        const currentIndex = focusedId ? flattenedNodes.findIndex((n) => n.id === focusedId) : -1

        switch (e.key) {
          case 'ArrowDown': {
            e.preventDefault()
            const nextIndex = currentIndex < flattenedNodes.length - 1 ? currentIndex + 1 : 0
            setFocusedId(flattenedNodes[nextIndex].id)
            break
          }
          case 'ArrowUp': {
            e.preventDefault()
            const prevIndex = currentIndex > 0 ? currentIndex - 1 : flattenedNodes.length - 1
            setFocusedId(flattenedNodes[prevIndex].id)
            break
          }
          case 'ArrowRight': {
            e.preventDefault()
            if (focusedId && isFolder(focusedId)) {
              // 如果是文件夹且未展开，则展开
              if (!expandedItems?.includes(focusedId)) {
                setExpandedItems((prev) => [...(prev ?? []), focusedId])
              } else {
                // 如果已展开，移动到第一个子节点
                const currentNode = flattenedNodes.find((n) => n.id === focusedId)
                if (currentNode) {
                  const childIndex = flattenedNodes.findIndex((n) => n.parentId === focusedId)
                  if (childIndex !== -1) {
                    setFocusedId(flattenedNodes[childIndex].id)
                  }
                }
              }
            }
            break
          }
          case 'ArrowLeft': {
            e.preventDefault()
            if (focusedId) {
              // 如果是已展开的文件夹，折叠它
              if (isFolder(focusedId) && expandedItems?.includes(focusedId)) {
                setExpandedItems((prev) => prev?.filter((id) => id !== focusedId))
              } else {
                // 移动到父节点
                const parentId = findParentId(focusedId)
                if (parentId) {
                  setFocusedId(parentId)
                }
              }
            }
            break
          }
          case 'Enter': {
            e.preventDefault()
            if (focusedId) {
              if (isFolder(focusedId)) {
                // 文件夹：切换展开状态
                if (expandedItems?.includes(focusedId)) {
                  setExpandedItems((prev) => prev?.filter((id) => id !== focusedId))
                } else {
                  setExpandedItems((prev) => [...(prev ?? []), focusedId])
                }
              } else {
                // 文件：选中并打开
                selectItem(focusedId)
                onFileOpen?.(focusedId)
              }
            }
            break
          }
          case ' ': {
            e.preventDefault()
            if (focusedId && isFolder(focusedId)) {
              // 切换文件夹展开状态
              if (expandedItems?.includes(focusedId)) {
                setExpandedItems((prev) => prev?.filter((id) => id !== focusedId))
              } else {
                setExpandedItems((prev) => [...(prev ?? []), focusedId])
              }
            }
            break
          }
        }
      },
      [
        flattenedNodes,
        focusedId,
        expandedItems,
        isFolder,
        findParentId,
        selectItem,
        onFileOpen,
        setExpandedItems
      ]
    )

    const expandSpecificTargetedElements = useCallback(
      (elements?: TreeViewElement[], selectId?: string) => {
        if (!elements || !selectId) return
        const findParent = (currentElement: TreeViewElement, currentPath: string[] = []) => {
          const isSelectable = currentElement.isSelectable ?? true
          const newPath = [...currentPath, currentElement.id]
          if (currentElement.id === selectId) {
            if (isSelectable) {
              setExpandedItems((prev) => [...(prev ?? []), ...newPath])
            } else {
              if (newPath.includes(currentElement.id)) {
                newPath.pop()
                setExpandedItems((prev) => [...(prev ?? []), ...newPath])
              }
            }
            return
          }
          if (isSelectable && currentElement.children && currentElement.children.length > 0) {
            currentElement.children.forEach((child) => {
              findParent(child, newPath)
            })
          }
        }
        elements.forEach((element) => {
          findParent(element)
        })
      },
      [setExpandedItems]
    )

    useEffect(() => {
      if (initialSelectedId) {
        expandSpecificTargetedElements(elements, initialSelectedId)
      }
    }, [initialSelectedId, elements, expandSpecificTargetedElements])

    const direction = dir === 'rtl' ? 'rtl' : 'ltr'

    return (
      <TreeContext.Provider
        value={{
          selectedId,
          expandedItems,
          selectItem,
          setExpandedItems,
          indicator,
          openIcon,
          closeIcon,
          direction,
          focusedId,
          setFocusedId,
          elements,
          onFileOpen,
          onDrop: onFileDrop
        }}
      >
        <div
          ref={containerRef}
          className={cn('size-full', className)}
          tabIndex={0}
          onKeyDown={handleKeyDown}
          onFocus={() => {
            // 如果没有焦点项，聚焦第一个节点
            if (!focusedId && flattenedNodes.length > 0) {
              setFocusedId(flattenedNodes[0].id)
            }
          }}
          {...props}
        >
          <ScrollArea ref={ref} className="relative h-full px-2" dir={dir as Direction}>
            <AccordionPrimitive.Root
              type="multiple"
              value={expandedItems}
              className="flex flex-col gap-1"
              onValueChange={(value) => setExpandedItems((prev) => (prev === value ? prev : value))}
              dir={dir as Direction}
            >
              {children}
            </AccordionPrimitive.Root>
          </ScrollArea>
        </div>
      </TreeContext.Provider>
    )
  }
)

Tree.displayName = 'Tree'

const TreeIndicator = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => {
    const { direction } = useTree()

    return (
      <div
        dir={direction}
        ref={ref}
        className={cn(
          'bg-border/60 absolute left-1.5 h-full w-px rounded-md py-3 duration-300 ease-in-out rtl:right-1.5',
          className
        )}
        {...props}
      />
    )
  }
)

TreeIndicator.displayName = 'TreeIndicator'

type FolderProps = {
  expandedItems?: string[]
  element: string
  isSelectable?: boolean
  isSelect?: boolean
  /** 右键菜单内容（ContextMenuContent 组件） */
  folderContextMenu?: React.ReactNode
} & React.ComponentPropsWithoutRef<typeof AccordionPrimitive.Item>

const Folder = ({
  className,
  element,
  value,
  isSelectable = true,
  isSelect,
  folderContextMenu,
  children,
  ...props
}: FolderProps & React.HTMLAttributes<HTMLDivElement>) => {
  const {
    direction,
    expandedItems,
    indicator,
    setExpandedItems,
    openIcon,
    closeIcon,
    focusedId,
    setFocusedId,
    onDrop
  } = useTree()
  const isFocused = focusedId === value
  const [isDragOver, setIsDragOver] = useState(false)

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setIsDragOver(true)
  }, [])

  const handleDragLeave = useCallback(() => {
    setIsDragOver(false)
  }, [])

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setIsDragOver(false)
      const draggedId = e.dataTransfer.getData('text/plain')
      if (draggedId && draggedId !== value && onDrop) {
        onDrop(draggedId, value)
      }
    },
    [value, onDrop]
  )

  // 拖动目录本身
  const handleDragStart = useCallback(
    (e: React.DragEvent) => {
      e.dataTransfer.setData('text/plain', value)
      e.dataTransfer.effectAllowed = 'move'
    },
    [value]
  )

  const trigger = (
    <AccordionPrimitive.Trigger
      className={cn(
        'flex items-center gap-1 whitespace-nowrap rounded-md px-1 py-0.5 text-sm',
        className,
        {
          'bg-accent/40 text-accent-foreground': isSelect && isSelectable,
          'ring-1 ring-primary/50': isFocused,
          'bg-primary/20 ring-1 ring-primary': isDragOver,
          'cursor-pointer': isSelectable,
          'cursor-not-allowed opacity-50': !isSelectable
        }
      )}
      disabled={!isSelectable}
      onClick={() => setFocusedId(value)}
      draggable
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {expandedItems?.includes(value)
        ? (openIcon ?? <FolderOpenIcon className="size-4" />)
        : (closeIcon ?? <FolderIcon className="size-4" />)}
      <span>{element}</span>
    </AccordionPrimitive.Trigger>
  )

  return (
    <AccordionPrimitive.Item {...props} value={value} className="relative h-full overflow-hidden">
      {folderContextMenu ? (
        <ContextMenu>
          <ContextMenuTrigger asChild>{trigger}</ContextMenuTrigger>
          {folderContextMenu}
        </ContextMenu>
      ) : (
        trigger
      )}
      <AccordionPrimitive.Content className="data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down relative h-full overflow-hidden text-sm">
        {element && indicator && <TreeIndicator aria-hidden="true" />}
        <AccordionPrimitive.Root
          dir={direction}
          type="multiple"
          className="ml-5 flex flex-col gap-1 py-1 rtl:mr-5"
          value={expandedItems}
          onValueChange={(value) => setExpandedItems?.((prev) => (prev === value ? prev : value))}
        >
          {children}
        </AccordionPrimitive.Root>
      </AccordionPrimitive.Content>
    </AccordionPrimitive.Item>
  )
}

interface FileProps extends Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  'children' | 'contextMenu'
> {
  value: string
  isSelectable?: boolean
  isSelect?: boolean
  fileIcon?: React.ReactNode
  /** 右键菜单内容（ContextMenuContent 组件） */
  fileContextMenu?: React.ReactNode
  /** 是否有未保存的更改 */
  isDirty?: boolean
  children?: React.ReactNode
}

const File = forwardRef<HTMLButtonElement, FileProps>(
  (
    {
      value,
      className,
      isSelectable = true,
      isSelect,
      fileIcon,
      fileContextMenu,
      isDirty,
      children,
      ...props
    },
    ref
  ) => {
    const { direction, selectedId, selectItem, focusedId, setFocusedId, onFileOpen } = useTree()
    const isSelected = isSelect ?? selectedId === value
    const isFocused = focusedId === value

    const handleDragStart = useCallback(
      (e: React.DragEvent) => {
        e.dataTransfer.setData('text/plain', value)
        e.dataTransfer.effectAllowed = 'move'
      },
      [value]
    )

    const button = (
      <button
        ref={ref}
        type="button"
        disabled={!isSelectable}
        draggable
        onDragStart={handleDragStart}
        className={cn(
          'flex w-fit items-center gap-1 whitespace-nowrap rounded-md px-1 py-0.5 text-sm duration-200 ease-in-out rtl:pr-0 rtl:pl-1',
          {
            'bg-accent/40 text-accent-foreground': isSelected && isSelectable,
            'ring-1 ring-primary/50': isFocused
          },
          isSelectable ? 'cursor-pointer' : 'cursor-not-allowed opacity-50',
          direction === 'rtl' ? 'rtl' : 'ltr',
          className
        )}
        onClick={() => {
          setFocusedId(value)
          selectItem(value)
          onFileOpen?.(value)
        }}
        {...props}
      >
        {fileIcon ?? <FileIcon className="size-4" />}
        {children}
        {isDirty && (
          <span className="ml-0.5 text-orange-500" title="未保存">
            ●
          </span>
        )}
      </button>
    )

    // 如果提供了右键菜单，包装在 ContextMenu 中
    if (fileContextMenu) {
      return (
        <ContextMenu>
          <ContextMenuTrigger asChild>{button}</ContextMenuTrigger>
          {fileContextMenu}
        </ContextMenu>
      )
    }

    return button
  }
)

File.displayName = 'File'

const CollapseButton = ({
  elements,
  expandAll = false,
  children,
  ...props
}: {
  elements: TreeViewElement[]
  expandAll?: boolean
} & React.HTMLAttributes<HTMLButtonElement>) => {
  const { expandedItems, setExpandedItems } = useTree()

  const expendAllTree = useCallback(
    (elements: TreeViewElement[]) => {
      const expandTree = (element: TreeViewElement) => {
        const isSelectable = element.isSelectable ?? true
        if (isSelectable && element.children && element.children.length > 0) {
          setExpandedItems?.((prev) => [...(prev ?? []), element.id])
          element.children.forEach(expandTree)
        }
      }

      elements.forEach(expandTree)
    },
    [setExpandedItems]
  )

  const closeAll = useCallback(() => {
    setExpandedItems?.([])
  }, [setExpandedItems])

  useEffect(() => {
    if (expandAll) {
      expendAllTree(elements)
    }
  }, [expandAll, elements, expendAllTree])

  return (
    <Button
      variant={'ghost'}
      className={cn('absolute right-2 bottom-1 h-8 w-fit p-1', props.className)}
      onClick={expandedItems && expandedItems.length > 0 ? closeAll : () => expendAllTree(elements)}
      {...props}
    >
      {children}
      <span className="sr-only">Toggle</span>
    </Button>
  )
}

export { CollapseButton, File, Folder, Tree, type TreeViewElement, type FileProps }
