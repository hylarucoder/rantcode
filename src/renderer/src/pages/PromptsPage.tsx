/**
 * PromptsPage - Standalone page for managing prompt templates
 */

import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { ArrowLeft, MessageSquare } from 'lucide-react'
import { PromptTable } from '@/features/prompts/components'

export default function PromptsPage() {
  const navigate = useNavigate()

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-gradient-to-br from-background via-background to-muted/20">
      {/* Titlebar drag area */}
      <div className="titlebar h-10 w-full shrink-0" />

      {/* Header */}
      <div className="flex h-14 items-center justify-between border-b border-border/50 px-6 bg-background/30 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="h-8 w-8 rounded-full"
            onClick={() => void navigate(-1)}
            aria-label="返回"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
              <MessageSquare className="h-4 w-4 text-primary" />
            </div>
            <div>
              <h1 className="text-sm font-semibold">提示词管理</h1>
              <p className="text-xs text-muted-foreground">管理和自定义 AI 提示词模板</p>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6">
        <PromptTable />
      </div>
    </div>
  )
}
