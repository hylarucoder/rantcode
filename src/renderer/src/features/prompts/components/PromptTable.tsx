/**
 * PromptTable Component
 *
 * Table display for managing prompt templates with filters and actions.
 */

import { useState } from 'react'

import { Check, Copy, Filter, Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { usePromptsStore } from '@/features/prompts/hooks/usePromptsStore'
import type { PromptType, PromptUseCase } from '@shared/prompts'

import { PromptEditorDialog } from './PromptEditorDialog'
import { PromptTypeBadge } from './PromptTypeBadge'

interface FilterState {
  type?: PromptType
  useCase?: PromptUseCase
  search: string
}

const USE_CASE_LABELS: Record<PromptUseCase, string> = {
  copywriting: '文案创作',
  'video-making': '视频制作',
  'generate-idea': '选题生成',
  general: '通用'
}

export function PromptTable() {
  const { library, deletePrompt, duplicatePrompt: _duplicatePrompt } = usePromptsStore()

  const [filters, setFilters] = useState<FilterState>({ search: '' })
  const [editingId, setEditingId] = useState<string | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  // Filter prompts
  const filteredPrompts = Object.values(library.prompts).filter((prompt) => {
    if (filters.type && prompt.type !== filters.type) return false
    if (filters.useCase && prompt.useCase !== filters.useCase) return false
    if (filters.search && !prompt.purpose.toLowerCase().includes(filters.search.toLowerCase())) {
      return false
    }
    return true
  })

  const handleEdit = (id: string) => {
    setEditingId(id)
  }

  const handleDelete = (id: string) => {
    const prompt = library.prompts[id]
    if (prompt?.isSystem) {
      toast.error('系统预设提示词不能删除')
      return
    }
    deletePrompt(id)
    toast.success('提示词已删除')
  }

  async function handleCopyToClipboard(id: string, e?: React.MouseEvent): Promise<void> {
    e?.stopPropagation()
    const prompt = library.prompts[id]
    if (!prompt) return

    try {
      await navigator.clipboard.writeText(prompt.content)
      setCopiedId(id)
      toast.success('提示词已复制到剪贴板')
      setTimeout(() => setCopiedId(null), 2000)
    } catch {
      toast.error('复制失败')
    }
  }

  function handleRowClick(id: string): void {
    handleEdit(id)
  }

  function getCopyIcon(promptId: string): React.ReactNode {
    if (copiedId === promptId) {
      return <Check className="h-4 w-4 text-green-500" />
    }
    return <Copy className="h-4 w-4" />
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="relative">
            <Filter className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="搜索提示词..."
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              className="h-9 w-64 rounded-md border border-input bg-background pl-8 pr-3 text-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>

          {/* Type filter */}
          <select
            value={filters.type ?? 'all'}
            onChange={(e) =>
              setFilters({
                ...filters,
                type: e.target.value === 'all' ? undefined : (e.target.value as PromptType)
              })
            }
            className="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="all">全部类型</option>
            <option value="youtube">YouTube</option>
            <option value="personal">Personal</option>
          </select>

          {/* Use Case filter */}
          <select
            value={filters.useCase ?? 'all'}
            onChange={(e) =>
              setFilters({
                ...filters,
                useCase: e.target.value === 'all' ? undefined : (e.target.value as PromptUseCase)
              })
            }
            className="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="all">全部场景</option>
            {Object.entries(USE_CASE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <Button onClick={() => setIsCreating(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          新建提示词
        </Button>
      </div>

      {/* Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[200px]">Purpose (目的)</TableHead>
              <TableHead className="w-[120px]">Type</TableHead>
              <TableHead className="w-[150px]">Use Case</TableHead>
              <TableHead>Output</TableHead>
              <TableHead className="w-[100px]">App</TableHead>
              <TableHead className="w-[120px]">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredPrompts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                  暂无提示词，点击&ldquo;新建提示词&rdquo;开始创建
                </TableCell>
              </TableRow>
            ) : (
              filteredPrompts.map((prompt) => (
                <TableRow
                  key={prompt.id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => handleRowClick(prompt.id)}
                >
                  <TableCell className="font-medium">
                    {prompt.purpose}
                    {prompt.isSystem && (
                      <Badge variant="secondary" className="ml-2">
                        系统
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <PromptTypeBadge type={prompt.type} />
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{USE_CASE_LABELS[prompt.useCase]}</Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{prompt.output || '-'}</TableCell>
                  <TableCell className="text-muted-foreground">{prompt.app || '-'}</TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleEdit(prompt.id)
                        }}
                        title="编辑"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={(e) => void handleCopyToClipboard(prompt.id, e)}
                        title="复制"
                      >
                        {getCopyIcon(prompt.id)}
                      </Button>
                      {!prompt.isSystem && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:text-destructive"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleDelete(prompt.id)
                          }}
                          title="删除"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Editor Dialog */}
      {(isCreating || editingId) && (
        <PromptEditorDialog
          promptId={editingId}
          open={isCreating || !!editingId}
          onClose={() => {
            setIsCreating(false)
            setEditingId(null)
          }}
        />
      )}
    </div>
  )
}
