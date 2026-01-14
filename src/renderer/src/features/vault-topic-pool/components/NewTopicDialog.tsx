/**
 * 新建选题对话框
 */

import { memo, useState, useCallback, useEffect } from 'react'
import { Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { toast } from 'sonner'
import type { TopicStatus, TopicSource } from '@/features/workspace/types'
import { TOPIC_COLUMNS, SOURCE_CONFIG } from './constants'

export interface NewTopicDialogProps {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  onCreate: (data: {
    title: string
    description: string
    status: TopicStatus
    sourceType: TopicSource
    tags: string[]
  }) => void
}

export const NewTopicDialog = memo(function NewTopicDialog({
  open: externalOpen,
  onOpenChange: externalOnOpenChange,
  onCreate
}: NewTopicDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false)
  const open = externalOpen !== undefined ? externalOpen : internalOpen
  const setOpen = externalOnOpenChange || setInternalOpen

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState<TopicStatus>('idea')
  const [sourceType, setSourceType] = useState<TopicSource>('manual')
  const [tags, setTags] = useState<string[]>([])
  const [tagInput, setTagInput] = useState('')

  const resetForm = useCallback(() => {
    setTitle('')
    setDescription('')
    setStatus('idea')
    setSourceType('manual')
    setTags([])
    setTagInput('')
  }, [])

  const handleSubmit = useCallback(() => {
    if (!title.trim()) {
      toast.error('请输入选题标题')
      return
    }

    onCreate({
      title: title.trim(),
      description: description.trim(),
      status,
      sourceType,
      tags
    })

    setOpen(false)
    resetForm()
  }, [title, description, status, sourceType, tags, onCreate, setOpen, resetForm])

  const handleAddTag = useCallback(() => {
    const tag = tagInput.trim()
    if (tag && !tags.includes(tag)) {
      setTags([...tags, tag])
      setTagInput('')
    }
  }, [tagInput, tags])

  const handleRemoveTag = useCallback(
    (tag: string) => {
      setTags(tags.filter((t) => t !== tag))
    },
    [tags]
  )

  // Cmd+Enter 快捷键提交
  useEffect(() => {
    if (!open) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault()
        handleSubmit()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, handleSubmit])

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen)
        if (!isOpen) resetForm()
      }}
    >
      <DialogTrigger asChild>
        <Button variant="default" size="sm" className="gap-2">
          <Plus className="h-4 w-4" />
          新建选题
        </Button>
      </DialogTrigger>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>新建选题</DialogTitle>
          <DialogDescription>创建一个新的视频选题</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          {/* 标题 */}
          <div className="grid gap-2">
            <label htmlFor="topic-title" className="text-sm font-medium">
              标题 <span className="text-destructive">*</span>
            </label>
            <Input
              id="topic-title"
              placeholder="输入选题标题"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          {/* 描述 */}
          <div className="grid gap-2">
            <label htmlFor="topic-desc" className="text-sm font-medium">
              描述 <span className="text-muted-foreground text-xs">(可选)</span>
            </label>
            <Textarea
              id="topic-desc"
              placeholder="简要描述这个选题的内容"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="resize-none"
            />
          </div>

          {/* 初始状态 */}
          <div className="grid gap-2">
            <label htmlFor="topic-status" className="text-sm font-medium">
              初始状态
            </label>
            <Select value={status} onValueChange={(v) => setStatus(v as TopicStatus)}>
              <SelectTrigger id="topic-status" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TOPIC_COLUMNS.map((col) => (
                  <SelectItem key={col.id} value={col.id}>
                    <div className="flex items-center gap-2">
                      <span className={cn('h-2 w-2 rounded-full', col.color)} />
                      {col.label}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* 来源 */}
          <div className="grid gap-2">
            <label htmlFor="topic-source" className="text-sm font-medium">
              来源
            </label>
            <Select value={sourceType} onValueChange={(v) => setSourceType(v as TopicSource)}>
              <SelectTrigger id="topic-source" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(SOURCE_CONFIG).map(([key, config]) => (
                  <SelectItem key={key} value={key}>
                    <div className="flex items-center gap-2">
                      <span className={cn('h-2 w-2 rounded-full', config.color.split(' ')[0])} />
                      {config.label}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* 标签 */}
          <div className="grid gap-2">
            <label htmlFor="topic-tags" className="text-sm font-medium">
              标签 <span className="text-muted-foreground text-xs">(可选)</span>
            </label>
            <div className="flex gap-2">
              <Input
                id="topic-tags"
                placeholder="输入标签后按回车"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleAddTag()
                  }
                }}
              />
              <Button type="button" variant="outline" onClick={handleAddTag}>
                添加
              </Button>
            </div>
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded bg-secondary px-2 py-1 text-xs flex items-center gap-1"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tag)}
                      className="hover:text-destructive"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            取消
          </Button>
          <Button onClick={handleSubmit} disabled={!title.trim()}>
            创建
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
})
