/**
 * 选题表单对话框
 *
 * 统一的新建/编辑选题对话框，支持两种模式。
 * 抽象自 NewTopicDialog 和 EditTopicDialog 的共同逻辑。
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
import type { Topic, TopicStatus, TopicSource } from '@/features/workspace/types'
import { TOPIC_COLUMNS, SOURCE_CONFIG, canTransitionTo } from './constants'

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export interface TopicFormData {
  title: string
  description: string
  status: TopicStatus
  sourceType: TopicSource
  confidence?: number
  tags: string[]
}

interface BaseProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface CreateModeProps extends BaseProps {
  mode: 'create'
  onCreate: (data: TopicFormData) => void
  topic?: never
  onSave?: never
  /** 是否显示触发按钮 */
  showTrigger?: boolean
}

interface EditModeProps extends BaseProps {
  mode: 'edit'
  topic: Topic
  onSave: (topicId: string, updates: Partial<Topic>) => void
  onCreate?: never
  showTrigger?: never
}

export type TopicFormDialogProps = CreateModeProps | EditModeProps

// ─────────────────────────────────────────────────────────────────────────────
// 子组件：标签输入
// ─────────────────────────────────────────────────────────────────────────────

interface TagInputProps {
  tags: string[]
  tagInput: string
  onTagInputChange: (value: string) => void
  onAddTag: () => void
  onRemoveTag: (tag: string) => void
  id: string
}

function TagInput({ tags, tagInput, onTagInputChange, onAddTag, onRemoveTag, id }: TagInputProps) {
  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        标签 <span className="text-muted-foreground text-xs">(可选)</span>
      </label>
      <div className="flex gap-2">
        <Input
          id={id}
          placeholder="输入标签后按回车"
          value={tagInput}
          onChange={(e) => onTagInputChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              onAddTag()
            }
          }}
        />
        <Button type="button" variant="outline" onClick={onAddTag}>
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
                onClick={() => onRemoveTag(tag)}
                className="hover:text-destructive"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// 主组件
// ─────────────────────────────────────────────────────────────────────────────

export const TopicFormDialog = memo(function TopicFormDialog(props: TopicFormDialogProps) {
  const { mode, open, onOpenChange } = props
  const isEdit = mode === 'edit'
  const topic = isEdit ? props.topic : undefined

  // 表单状态
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState<TopicStatus>('idea')
  const [sourceType, setSourceType] = useState<TopicSource>('manual')
  const [confidence, setConfidence] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [tagInput, setTagInput] = useState('')

  // 初始化/重置表单
  const resetForm = useCallback(() => {
    if (isEdit && topic) {
      setTitle(topic.title)
      setDescription(topic.description || '')
      setStatus(topic.status)
      setSourceType(topic.sourceType || 'manual')
      setConfidence(topic.confidence?.toString() || '')
      setTags(topic.tags || [])
    } else {
      setTitle('')
      setDescription('')
      setStatus('idea')
      setSourceType('manual')
      setConfidence('')
      setTags([])
    }
    setTagInput('')
  }, [isEdit, topic])

  // 当 topic 变化或对话框打开时重置表单
  useEffect(() => {
    if (open) {
      resetForm()
    }
  }, [open, resetForm])

  // 提交处理
  const handleSubmit = useCallback(() => {
    if (!title.trim()) {
      toast.error('请输入选题标题')
      return
    }

    // 编辑模式：检查状态转换是否合法
    if (isEdit && topic && status !== topic.status && !canTransitionTo(topic.status, status)) {
      toast.error(`无法从 "${topic.status}" 转换到 "${status}"`)
      return
    }

    if (isEdit && topic) {
      const updates: Partial<Topic> = {
        title: title.trim(),
        description: description.trim() || undefined,
        status,
        sourceType,
        confidence: confidence ? parseInt(confidence, 10) : undefined,
        tags: tags.length > 0 ? tags : undefined
      }
      props.onSave(topic.id, updates)
    } else if (props.onCreate) {
      props.onCreate({
        title: title.trim(),
        description: description.trim(),
        status,
        sourceType,
        confidence: confidence ? parseInt(confidence, 10) : undefined,
        tags
      })
    }

    onOpenChange(false)
  }, [title, description, status, sourceType, confidence, tags, isEdit, topic, props, onOpenChange])

  // 标签处理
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

  const idPrefix = isEdit ? 'edit-topic' : 'topic'

  const dialogContent = (
    <DialogContent size="sm">
      <DialogHeader>
        <DialogTitle>{isEdit ? '编辑选题' : '新建选题'}</DialogTitle>
        <DialogDescription>{isEdit ? '修改选题信息' : '创建一个新的视频选题'}</DialogDescription>
      </DialogHeader>
      <div className="grid gap-4 py-4">
        {/* 标题 */}
        <div className="grid gap-2">
          <label htmlFor={`${idPrefix}-title`} className="text-sm font-medium">
            标题 <span className="text-destructive">*</span>
          </label>
          <Input
            id={`${idPrefix}-title`}
            placeholder="输入选题标题"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        {/* 描述 */}
        <div className="grid gap-2">
          <label htmlFor={`${idPrefix}-desc`} className="text-sm font-medium">
            描述 <span className="text-muted-foreground text-xs">(可选)</span>
          </label>
          <Textarea
            id={`${idPrefix}-desc`}
            placeholder="简要描述这个选题的内容"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            className="resize-none"
          />
        </div>

        {/* 状态 */}
        <div className="grid gap-2">
          <label htmlFor={`${idPrefix}-status`} className="text-sm font-medium">
            {isEdit ? '状态' : '初始状态'}
          </label>
          <Select value={status} onValueChange={(v) => setStatus(v as TopicStatus)}>
            <SelectTrigger id={`${idPrefix}-status`} className="w-full">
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
          {isEdit && topic && status !== topic.status && !canTransitionTo(topic.status, status) && (
            <p className="text-xs text-destructive">无法从当前状态转换到此状态</p>
          )}
        </div>

        {/* 来源 */}
        <div className="grid gap-2">
          <label htmlFor={`${idPrefix}-source`} className="text-sm font-medium">
            来源
          </label>
          <Select value={sourceType} onValueChange={(v) => setSourceType(v as TopicSource)}>
            <SelectTrigger id={`${idPrefix}-source`} className="w-full">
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

        {/* 置信度 - 仅编辑模式显示 */}
        {isEdit && (
          <div className="grid gap-2">
            <label htmlFor={`${idPrefix}-confidence`} className="text-sm font-medium">
              置信度 (0-100) <span className="text-muted-foreground text-xs">(可选)</span>
            </label>
            <Input
              id={`${idPrefix}-confidence`}
              type="number"
              min="0"
              max="100"
              placeholder="AI评估的选题可行性"
              value={confidence}
              onChange={(e) => setConfidence(e.target.value)}
            />
          </div>
        )}

        {/* 标签 */}
        <TagInput
          id={`${idPrefix}-tags`}
          tags={tags}
          tagInput={tagInput}
          onTagInputChange={setTagInput}
          onAddTag={handleAddTag}
          onRemoveTag={handleRemoveTag}
        />
      </div>
      <DialogFooter>
        <Button variant="ghost" onClick={() => onOpenChange(false)}>
          取消
        </Button>
        <Button onClick={handleSubmit} disabled={!title.trim()}>
          {isEdit ? '保存' : '创建'}
        </Button>
      </DialogFooter>
    </DialogContent>
  )

  // 新建模式可以显示触发按钮
  if (!isEdit && props.showTrigger) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogTrigger asChild>
          <Button variant="default" size="sm" className="gap-2">
            <Plus className="h-4 w-4" />
            新建选题
          </Button>
        </DialogTrigger>
        {dialogContent}
      </Dialog>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {dialogContent}
    </Dialog>
  )
})

// ─────────────────────────────────────────────────────────────────────────────
// 兼容性导出 - 保持向后兼容
// ─────────────────────────────────────────────────────────────────────────────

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

  return (
    <TopicFormDialog
      mode="create"
      open={open}
      onOpenChange={setOpen}
      onCreate={onCreate}
      showTrigger={externalOpen === undefined}
    />
  )
})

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
  return (
    <TopicFormDialog
      mode="edit"
      topic={topic}
      open={open}
      onOpenChange={onOpenChange}
      onSave={onSave}
    />
  )
})
