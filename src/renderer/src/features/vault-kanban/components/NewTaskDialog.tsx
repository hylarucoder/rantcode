/**
 * 新建任务对话框
 */

import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'

import type { TaskPriority, TaskStatus } from '@shared/schemas/task'
import type { ProjectFolder } from '@/hooks'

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

import { columns, priorityConfig } from '../types'

interface NewTaskDialogProps {
  open?: boolean // 外部控制的打开状态（可选，用于支持快捷键）
  onOpenChange?: (open: boolean) => void // 状态变化回调
  /** Available project folders to select from */
  projectFolders: ProjectFolder[]
  onCreateTask: (params: {
    prompt: string
    status: TaskStatus
    priority: TaskPriority
    owner: string
    projectPath: string
  }) => void
}

export function NewTaskDialog({
  open: externalOpen,
  onOpenChange: externalOnOpenChange,
  projectFolders,
  onCreateTask
}: NewTaskDialogProps) {
  const { t } = useTranslation()
  // Internal state for backward compatibility when external control is not provided
  const [internalOpen, setInternalOpen] = useState(false)
  const [prompt, setPrompt] = useState('')
  const [status, setStatus] = useState<TaskStatus>('backlog')
  const [priority, setPriority] = useState<TaskPriority>('P2')
  const [owner, setOwner] = useState('')
  const [selectedProjectPath, setSelectedProjectPath] = useState<string>('')

  // Set default project when projectFolders change
  useEffect(() => {
    if (projectFolders.length > 0 && !selectedProjectPath) {
      setSelectedProjectPath(projectFolders[0].path)
    }
  }, [projectFolders, selectedProjectPath])

  // Determine whether to use external or internal state
  const isControlled = externalOpen !== undefined
  const open = isControlled ? externalOpen : internalOpen
  const setOpen = isControlled ? externalOnOpenChange! : setInternalOpen

  // React Compiler 自动 memoize
  const resetForm = useCallback(() => {
    setPrompt('')
    setStatus('backlog')
    setPriority('P2')
    setOwner('')
    // Reset to first project if available
    if (projectFolders.length > 0) {
      setSelectedProjectPath(projectFolders[0].path)
    }
  }, [projectFolders])

  // React Compiler 自动 memoize
  const handleSubmit = useCallback(() => {
    if (!prompt.trim()) {
      toast.error(t('workspace.kanban.newTask.promptRequired'))
      return
    }

    if (!selectedProjectPath) {
      toast.error(t('workspace.kanban.newTask.projectRequired'))
      return
    }

    onCreateTask({
      prompt: prompt.trim(),
      status,
      priority,
      owner: owner.trim(),
      projectPath: selectedProjectPath
    })

    setOpen(false)
    resetForm()
  }, [prompt, status, priority, owner, selectedProjectPath, onCreateTask, resetForm, setOpen, t])

  // Cmd+Enter 快捷键提交表单
  useEffect(() => {
    if (!open) return

    const handleKeyDown = (e: KeyboardEvent) => {
      // Cmd/Ctrl + Enter 提交表单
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
          {t('workspace.kanban.newTask.button')}
        </Button>
      </DialogTrigger>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{t('workspace.kanban.newTask.title')}</DialogTitle>
          <DialogDescription>{t('workspace.kanban.newTask.description')}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          {/* 所属项目 */}
          <div className="grid gap-2">
            <label className="text-sm font-medium">{t('workspace.kanban.newTask.project')}</label>
            <Select value={selectedProjectPath} onValueChange={setSelectedProjectPath}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder={t('workspace.kanban.newTask.projectPlaceholder')} />
              </SelectTrigger>
              <SelectContent>
                {projectFolders.map((folder) => (
                  <SelectItem key={folder.path} value={folder.path}>
                    {folder.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* 任务提示词 */}
          <div className="grid gap-2">
            <label htmlFor="task-prompt" className="text-sm font-medium">
              {t('workspace.kanban.newTask.prompt')}
            </label>
            <Textarea
              id="task-prompt"
              placeholder={t('workspace.kanban.newTask.promptPlaceholder')}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={4}
              className="resize-none"
            />
            <p className="text-xs text-muted-foreground">
              {t('workspace.kanban.newTask.promptHint')}
            </p>
          </div>

          {/* 初始状态 */}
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
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            {t('common.button.cancel')}
          </Button>
          <Button onClick={handleSubmit} disabled={!prompt.trim() || !selectedProjectPath}>
            {t('workspace.kanban.newTask.sendToChat')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
