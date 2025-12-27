/**
 * 上传缩略图对话框
 */

import { memo, useState, useCallback, useRef } from 'react'
import { Upload, X } from 'lucide-react'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import type { Topic } from '@/features/workspace/types'

export interface UploadDialogProps {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  topics: Topic[]
  onUpload: (files: File[], topicId: string) => void
}

export const UploadDialog = memo(function UploadDialog({
  open: externalOpen,
  onOpenChange: externalOnOpenChange,
  topics,
  onUpload
}: UploadDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false)
  const open = externalOpen !== undefined ? externalOpen : internalOpen
  const setOpen = externalOnOpenChange || setInternalOpen

  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [selectedTopicId, setSelectedTopicId] = useState<string | undefined>(undefined)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const resetForm = useCallback(() => {
    setSelectedFiles([])
    setSelectedTopicId(undefined)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }, [])

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    setSelectedFiles((prev) => [...prev, ...files])
  }, [])

  const handleRemoveFile = useCallback((index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index))
  }, [])

  const handleUpload = useCallback(() => {
    if (selectedFiles.length === 0) {
      return
    }

    if (!selectedTopicId) {
      // 如果没有选择选题，使用空字符串（未关联）
    }

    onUpload(selectedFiles, selectedTopicId)
    setOpen(false)
    resetForm()
  }, [selectedFiles, selectedTopicId, onUpload, setOpen, resetForm])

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
          <Upload className="h-4 w-4" />
          上传缩略图
        </Button>
      </DialogTrigger>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>上传缩略图</DialogTitle>
          <DialogDescription>选择图片文件并关联到选题</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          {/* 选择文件 */}
          <div className="grid gap-2">
            <label className="text-sm font-medium">选择图片</label>
            <div className="flex gap-2">
              <Input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/jpg,image/webp"
                multiple
                onChange={handleFileSelect}
                className="flex-1"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
              >
                浏览
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              支持 PNG、JPEG、WebP 格式，可多选
            </p>
          </div>

          {/* 已选择的文件 */}
          {selectedFiles.length > 0 && (
            <div className="grid gap-2">
              <label className="text-sm font-medium">已选择 {selectedFiles.length} 个文件</label>
              <div className="flex flex-col gap-1 max-h-32 overflow-y-auto">
                {selectedFiles.map((file, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between gap-2 p-2 bg-muted rounded text-sm"
                  >
                    <span className="truncate flex-1">{file.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {(file.size / 1024).toFixed(1)} KB
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 shrink-0"
                      onClick={() => handleRemoveFile(index)}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 关联选题 */}
          <div className="grid gap-2">
            <label className="text-sm font-medium">
              关联选题 <span className="text-muted-foreground text-xs">(可选)</span>
            </label>
            <Select
              value={selectedTopicId || "none"}
              onValueChange={(v) => setSelectedTopicId(v === "none" ? undefined : v)}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="选择要关联的选题" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">不关联</SelectItem>
                {topics.map((topic) => (
                  <SelectItem key={topic.id} value={topic.id}>
                    {topic.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              可以稍后在缩略图池中关联选题
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            取消
          </Button>
          <Button onClick={handleUpload} disabled={selectedFiles.length === 0}>
            上传 ({selectedFiles.length})
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
})
