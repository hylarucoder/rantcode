/**
 * PromptsPanel Component
 *
 * Panel for managing prompt templates (integrated into workspace).
 */

import { PromptTable } from '@/features/prompts/components'

export function PromptsPanel() {
  return (
    <div className="flex h-full flex-col overflow-hidden bg-gradient-to-br from-background via-background to-muted/20">
      {/* Header */}
      <div className="flex h-14 items-center justify-between border-b border-border/50 px-6 bg-background/30 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
            <span className="text-primary font-semibold">P</span>
          </div>
          <div>
            <h1 className="text-sm font-semibold">提示词管理</h1>
            <p className="text-xs text-muted-foreground">管理和自定义 AI 提示词模板</p>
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
