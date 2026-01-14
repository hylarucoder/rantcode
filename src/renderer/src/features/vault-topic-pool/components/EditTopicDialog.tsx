/**
 * 编辑选题对话框
 */

import { memo, useState, useCallback, useEffect } from 'react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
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
import type { Topic, TopicStatus, TopicSource } from '@/features/workspace/types'
import { TOPIC_COLUMNS, SOURCE_CONFIG, canTransitionTo } from './constants'

export interface EditTopicDialogProps {
  topic: Topic
  open: boolean
  onOpenChange: (open: boolean) => void
  onSave: (topicId: string, updates: Partial<Topic>) => void
}

export const EditTopicDialog = memo(function EditTopicDialog({
  topic,
  open,
  onOpenChange,
  onSave
}: EditTopicDialogProps) {
  const [title, setTitle] = useState(topic.title)
  const [description, setDescription] = useState(topic.description || '')
  const [status, setStatus] = useState<TopicStatus>(topic.status)
  const [sourceType, setSourceType] = useState<TopicSource>(topic.sourceType || 'manual')
  const [confidence, setConfidence] = useState(topic.confidence?.toString() || '')
  const [tags, setTags] = useState<string[]>(topic.tags || [])
  const [tagInput, setTagInput] = useState('')

  // 当 topic 变化时更新表单
  useEffect(() => {
    setTitle(topic.title)
    setDescription(topic.description || '')
    setStatus(topic.status)
    setSourceType(topic.sourceType || 'manual')
    setConfidence(topic.confidence?.toString() || '')
    setTags(topic.tags || [])
    setTagInput('')
  }, [topic])

  const handleSubmit = useCallback(() => {
    if (!title.trim()) {
      toast.error('请输入选题标题')
      return
    }

    // 检查状态转换是否合法
    if (status !== topic.status && !canTransitionTo(topic.status, status)) {
      toast.error(`无法从 "${topic.status}" 转换到 "${status}"`)
      return
    }

    const updates: Partial<Topic> = {
      title: title.trim(),
      description: description.trim() || undefined,
      status,
      sourceType,
      confidence: confidence ? parseInt(confidence, 10) : undefined,
      tags: tags.length > 0 ? tags : undefined
    }

    onSave(topic.id, updates)
    onOpenChange(false)
  }, [title, description, status, sourceType, confidence, tags, topic, onSave, onOpenChange])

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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>编辑选题</DialogTitle>
          <DialogDescription>修改选题信息</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          {/* 标题 */}
          <div className="grid gap-2">
            <label htmlFor="edit-topic-title" className="text-sm font-medium">
              标题 <span className="text-destructive">*</span>
            </label>
            <Input
              id="edit-topic-title"
              placeholder="输入选题标题"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          {/* 描述 */}
          <div className="grid gap-2">
            <label htmlFor="edit-topic-desc" className="text-sm font-medium">
              描述
            </label>
            <Textarea
              id="edit-topic-desc"
              placeholder="简要描述这个选题的内容"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="resize-none"
            />
          </div>

          {/* 状态 */}
          <div className="grid gap-2">
            <label htmlFor="edit-topic-status" className="text-sm font-medium">
              状态
            </label>
            <Select value={status} onValueChange={(v) => setStatus(v as TopicStatus)}>
              <SelectTrigger id="edit-topic-status" className="w-full">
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
            {status !== topic.status && !canTransitionTo(topic.status, status) && (
              <p className="text-xs text-destructive">无法从当前状态转换到此状态</p>
            )}
          </div>

          {/* 来源 */}
          <div className="grid gap-2">
            <label htmlFor="edit-topic-source" className="text-sm font-medium">
              来源
            </label>
            <Select value={sourceType} onValueChange={(v) => setSourceType(v as TopicSource)}>
              <SelectTrigger id="edit-topic-source" className="w-full">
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

          {/* 置信度 */}
          <div className="grid gap-2">
            <label htmlFor="edit-confidence" className="text-sm font-medium">
              置信度 (0-100) <span className="text-muted-foreground text-xs">(可选)</span>
            </label>
            <Input
              id="edit-confidence"
              type="number"
              min="0"
              max="100"
              placeholder="AI评估的选题可行性"
              value={confidence}
              onChange={(e) => setConfidence(e.target.value)}
            />
          </div>

          {/* 标签 */}
          <div className="grid gap-2">
            <label htmlFor="edit-topic-tags" className="text-sm font-medium">
              标签
            </label>
            <div className="flex gap-2">
              <Input
                id="edit-topic-tags"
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
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button onClick={handleSubmit} disabled={!title.trim()}>
            保存
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
})
