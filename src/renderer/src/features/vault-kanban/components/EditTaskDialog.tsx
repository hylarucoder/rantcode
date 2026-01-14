/**
 * 编辑任务对话框
 * 用于编辑任务的 frontmatter 字段
 */

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'

import type { Task, TaskPriority, TaskStatus } from '@shared/schemas/task'
import { FS_BASE_KEYS } from '@shared/constants'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { fetchFile } from '@/features/docs/api/fsApi'
import { updateFrontmatterFields } from '@/features/workspace/utils/frontmatterParser'
import { orpc } from '@/lib/orpcQuery'

import { columns, priorityConfig } from '../types'

interface EditTaskDialogProps {
  task: Task | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: () => void
  t: (key: string, options?: Record<string, string>) => string
}

export function EditTaskDialog({ task, open, onOpenChange, onSaved, t }: EditTaskDialogProps) {
  const [title, setTitle] = useState('')
  const [status, setStatus] = useState<TaskStatus>('backlog')
  const [priority, setPriority] = useState<TaskPriority>('P2')
  const [owner, setOwner] = useState('')
  const [saving, setSaving] = useState(false)

  // 当 task 变化时同步表单状态
  useEffect(() => {
    if (task) {
      setTitle(task.title)
      setStatus(task.status)
      setPriority(task.priority ?? 'P2')
      setOwner(task.owner ?? '')
    }
  }, [task])

  const handleSave = useCallback(async () => {
    if (!task) return

    setSaving(true)
    try {
      // 读取当前文件内容
      const { content } = await fetchFile({
        base: FS_BASE_KEYS.VAULT_ROOT,
        path: task.filePath
      })

      // 更新多个 frontmatter 字段
      const updates: Record<string, string> = {
        title,
        status,
        priority,
        owner
      }
      const newContent = updateFrontmatterFields(content, updates)

      // 写回文件
      await (
        orpc.fs.write as {
          call: (opts: { base: string; path: string; content: string }) => Promise<{ ok: boolean }>
        }
      ).call({
        base: FS_BASE_KEYS.VAULT_ROOT,
        path: task.filePath,
        content: newContent
      })

      toast.success(t('workspace.kanban.taskSaved'))
      onOpenChange(false)
      onSaved()
    } catch (error) {
      console.error('Failed to save task:', error)
      toast.error(t('workspace.kanban.saveFailed'))
    } finally {
      setSaving(false)
    }
  }, [task, title, status, priority, owner, onOpenChange, onSaved, t])

  if (!task) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{t('workspace.kanban.editTask.title')}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          {/* 标题 */}
          <div className="grid gap-2">
            <label htmlFor="task-title" className="text-sm font-medium">
              {t('workspace.kanban.editTask.taskTitle')}
            </label>
            <Input
              id="task-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('workspace.kanban.editTask.titlePlaceholder')}
            />
          </div>

          {/* 状态 */}
          <div className="grid gap-2">
            <label className="text-sm font-medium">{t('workspace.kanban.newTask.status')}</label>
            <Select value={status} onValueChange={(v) => setStatus(v as TaskStatus)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {columns.map((col) => (
                  <SelectItem key={col.id} value={col.id}>
                    <div className="flex items-center gap-2">
                      <span className={cn('h-2 w-2 rounded-full', col.color)} />
                      {t(col.labelKey)}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* 优先级 */}
          <div className="grid gap-2">
            <label className="text-sm font-medium">{t('workspace.kanban.newTask.priority')}</label>
            <Select value={priority} onValueChange={(v) => setPriority(v as TaskPriority)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(['P0', 'P1', 'P2'] as const).map((p) => (
                  <SelectItem key={p} value={p}>
                    <span
                      className={cn(
                        'rounded px-1.5 py-0.5 text-xs font-semibold',
                        priorityConfig[p].color
                      )}
                    >
                      {priorityConfig[p].label}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* 负责人 */}
          <div className="grid gap-2">
            <label htmlFor="task-owner" className="text-sm font-medium">
              {t('workspace.kanban.newTask.owner')}
              <span className="ml-1 text-muted-foreground text-xs">
                {t('common.label.optional')}
              </span>
            </label>
            <Input
              id="task-owner"
              placeholder={t('workspace.kanban.newTask.ownerPlaceholder')}
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
            />
          </div>

          {/* 文件路径 (只读) */}
          <div className="grid gap-2">
            <label className="text-sm font-medium text-muted-foreground">
              {t('workspace.kanban.editTask.filePath')}
            </label>
            <p className="text-xs text-muted-foreground truncate">{task.filePath}</p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t('common.button.cancel')}
          </Button>
          <Button onClick={handleSave} disabled={saving || !title.trim()}>
            {saving ? t('common.button.saving') : t('common.button.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
