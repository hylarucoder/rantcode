/**
 * PromptEditorDialog Component
 *
 * Dialog for creating and editing prompt templates.
 */

import { useState, useEffect } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { usePromptsStore } from '@/features/prompts/hooks/usePromptsStore'
import { toast } from 'sonner'
import type { PromptType, PromptUseCase } from '@shared/prompts'

interface PromptEditorDialogProps {
  promptId: string | null
  open: boolean
  onClose: () => void
}

const USE_CASE_LABELS: Record<PromptUseCase, string> = {
  copywriting: '文案创作',
  'video-making': '视频制作',
  'generate-idea': '选题生成',
  general: '通用'
}

export function PromptEditorDialog({ promptId, open, onClose }: PromptEditorDialogProps) {
  const { library, addPrompt, updatePrompt } = usePromptsStore()

  const isEdit = !!promptId
  const existingPrompt = promptId ? library.prompts[promptId] : null

  const [formData, setFormData] = useState({
    purpose: '',
    type: 'youtube' as PromptType,
    useCase: 'copywriting' as PromptUseCase,
    content: '',
    output: '',
    app: ''
  })

  // Load existing data when editing
  useEffect(() => {
    if (existingPrompt) {
      setFormData({
        purpose: existingPrompt.purpose,
        type: existingPrompt.type,
        useCase: existingPrompt.useCase,
        content: existingPrompt.content,
        output: existingPrompt.output ?? '',
        app: existingPrompt.app ?? ''
      })
    } else {
      // Reset form for new prompt
      setFormData({
        purpose: '',
        type: 'youtube',
        useCase: 'copywriting',
        content: '',
        output: '',
        app: ''
      })
    }
  }, [existingPrompt, open])

  const handleSubmit = () => {
    // Validation
    if (!formData.purpose.trim()) {
      toast.error('请输入提示词目的')
      return
    }
    if (!formData.content.trim()) {
      toast.error('请输入提示词内容')
      return
    }

    if (isEdit && promptId) {
      updatePrompt(promptId, formData)
      toast.success('提示词已更新')
    } else {
      addPrompt(formData)
      toast.success('提示词已创建')
    }
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? '编辑提示词' : '新建提示词'}</DialogTitle>
          <DialogDescription>
            {isEdit ? '修改提示词配置和内容' : '创建一个新的自定义提示词'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Purpose */}
          <div className="space-y-2">
            <Label htmlFor="purpose">Purpose (目的) *</Label>
            <Input
              id="purpose"
              value={formData.purpose}
              onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
              placeholder="例如: YouTube 视频脚本生成器"
            />
          </div>

          {/* Type & Use Case */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="type">Type</Label>
              <Select
                value={formData.type}
                onValueChange={(value) => setFormData({ ...formData, type: value as PromptType })}
              >
                <SelectTrigger id="type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="youtube">YouTube</SelectItem>
                  <SelectItem value="personal">Personal</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="useCase">Use Case</Label>
              <Select
                value={formData.useCase}
                onValueChange={(value) =>
                  setFormData({ ...formData, useCase: value as PromptUseCase })
                }
              >
                <SelectTrigger id="useCase">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(USE_CASE_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Content */}
          <div className="space-y-2">
            <Label htmlFor="content">Content (提示词内容) *</Label>
            <Textarea
              id="content"
              value={formData.content}
              onChange={(e) => setFormData({ ...formData, content: e.target.value })}
              placeholder="输入完整的提示词内容..."
              rows={12}
              className="font-mono text-sm"
            />
          </div>

          {/* Output */}
          <div className="space-y-2">
            <Label htmlFor="output">Output (期望输出格式)</Label>
            <Input
              id="output"
              value={formData.output}
              onChange={(e) => setFormData({ ...formData, output: e.target.value })}
              placeholder="例如: Markdown 格式的视频脚本"
            />
          </div>

          {/* App */}
          <div className="space-y-2">
            <Label htmlFor="app">App (关联应用)</Label>
            <Input
              id="app"
              value={formData.app}
              onChange={(e) => setFormData({ ...formData, app: e.target.value })}
              placeholder="例如: Notion / Obsidian"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            取消
          </Button>
          <Button onClick={handleSubmit}>{isEdit ? '保存修改' : '创建提示词'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
