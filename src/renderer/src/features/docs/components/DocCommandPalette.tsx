import { useEffect, useMemo, useState } from 'react'

import { File } from 'lucide-react'

import { useVault } from '@/app/providers'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList
} from '@/components/ui/command'
import { fetchFile, useFsTreeQuery } from '@/features/docs'
import { FILE_TREE_DEPTH } from '@/features/docs/constants'
import type { DocMeta, FsTreeNode } from '@/types'
import type { FsBase } from '@shared/constants'
import { FS_BASE_KEYS } from '@shared/constants'
import { getFileName } from '@shared/utils/path'

interface FileEntry {
  path: string
  name: string
}

interface FileGroup {
  label: FsBase
  files: FileEntry[]
  base: FsBase
}

interface Props {
  onDocChange: (doc: DocMeta | null) => void
}

function flattenTree(root: FsTreeNode | null): FileEntry[] {
  if (!root) return []

  const result: FileEntry[] = []

  function walk(node: FsTreeNode): void {
    if (!node) return
    if (!node.dir) {
      const filePath = node.path || node.name
      result.push({ path: filePath, name: node.name || filePath })
    }
    for (const child of node.children || []) {
      walk(child)
    }
  }

  walk(root)
  return result
}

export default function DocCommandPalette({ onDocChange }: Props) {
  const { vaultId } = useVault()
  const [open, setOpen] = useState(false)
  // 直接使用整个 vault 根目录
  const vaultTree = useFsTreeQuery({
    base: FS_BASE_KEYS.VAULT_ROOT,
    depth: FILE_TREE_DEPTH,
    vaultId,
    enabled: !!vaultId
  })

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault()
        setOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const vaultRoot = (vaultTree.data as FsTreeNode | null) ?? null
  const vaultFiles = useMemo(() => flattenTree(vaultRoot), [vaultRoot])
  const isLoading = vaultTree.isLoading

  const groups = useMemo((): FileGroup[] => {
    if (vaultFiles.length === 0) return []
    return [{ label: FS_BASE_KEYS.VAULT_ROOT, files: vaultFiles, base: FS_BASE_KEYS.VAULT_ROOT }]
  }, [vaultFiles])

  const handleSelect = async (path: string, base: FsBase) => {
    if (!vaultId) return
    try {
      const file = await fetchFile({ base, path })
      const doc: DocMeta = {
        path: file.path,
        content: file.content,
        title: getFileName(file.path)
      }
      onDocChange(doc)
      setOpen(false)
    } catch {
      // ignore
    }
  }

  function renderContent(): React.ReactNode {
    if (isLoading) {
      return <div className="p-2 text-xs text-muted-foreground">Loading...</div>
    }

    if (groups.length === 0) {
      return <CommandEmpty>没有可用的文档文件</CommandEmpty>
    }

    return groups.map((group) => (
      <CommandGroup key={group.label} heading={group.label}>
        {group.files.map((file) => (
          <CommandItem
            key={`${group.label}:${file.path}`}
            onSelect={() => void handleSelect(file.path, group.base)}
          >
            <File className="h-4 w-4" />
            <span className="truncate">{file.name}</span>
            <span className="ml-2 truncate text-muted-foreground">{file.path}</span>
          </CommandItem>
        ))}
      </CommandGroup>
    ))
  }

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder="搜索文档文件… (Cmd/Ctrl + K)" />
      <CommandList>{renderContent()}</CommandList>
    </CommandDialog>
  )
}
