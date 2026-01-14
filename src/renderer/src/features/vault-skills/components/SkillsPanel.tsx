/**
 * SkillsPanel Component
 *
 * Panel for viewing Claude Code skills from ~/.claude/skills/
 * Refactored to use MasterDetailPanel and useMarkdownRenderer
 */

import { Sparkles, ChevronRight, ChevronDown, Loader2, FileText, Folder } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'
import { orpc } from '@/lib/orpcQuery'
import { MarkdownContent } from '@/components/MarkdownContent'
import { MasterDetailPanel } from '@/components/layout/MasterDetailPanel'
import { useMarkdownRenderer } from '@/hooks/useMarkdownRenderer'
import { useState } from 'react'
import type { SkillInfo, SkillFile } from '@shared/orpc/schemas'

// ─────────────────────────────────────────────────────────────────────────────
// File Tree Component
// ─────────────────────────────────────────────────────────────────────────────

function FileTreeItem({ file, depth = 0 }: { file: SkillFile; depth?: number }) {
  const [expanded, setExpanded] = useState(true) // 默认展开

  const paddingLeft = depth * 16

  if (file.isDir) {
    return (
      <div>
        <div
          className="flex items-center gap-1 px-2 py-1.5 rounded hover:bg-accent/50 text-sm cursor-pointer select-none"
          style={{ paddingLeft }}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? (
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          )}
          <Folder className="h-4 w-4 text-amber-500 shrink-0" />
          <span className="font-medium">{file.name}</span>
        </div>
        {expanded && file.children && (
          <div>
            {file.children.map((child) => (
              <FileTreeItem key={child.path} file={child} depth={depth + 1} />
            ))}
          </div>
        )}
      </div>
    )
  }

  return (
    <div
      className="flex items-center gap-1 px-2 py-1.5 rounded hover:bg-accent/50 text-sm"
      style={{ paddingLeft: paddingLeft + 18 }} // 对齐到目录图标
    >
      <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
      <span>{file.name}</span>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────────────

function SkillCard({ skill, isSelected }: { skill: SkillInfo; isSelected: boolean }) {
  return (
    <Card
      className={cn(
        'cursor-pointer p-3 transition-all hover:bg-accent/50 overflow-hidden',
        isSelected && 'border-primary bg-accent'
      )}
    >
      <div className="flex items-start gap-2 overflow-hidden">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
        </div>
        <div className="min-w-0 flex-1 overflow-hidden">
          <h3 className="truncate text-sm font-medium">{skill.name}</h3>
          <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground break-words">
            {skill.description || 'No description'}
          </p>
          <p className="mt-1 text-xs text-muted-foreground/60">{skill.files?.length ?? 0} 个文件</p>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 self-center text-muted-foreground" />
      </div>
    </Card>
  )
}

function SkillPreview({ skill }: { skill: SkillInfo }) {
  const { html, isLoading, processedContent } = useMarkdownRenderer(skill.content, {
    stripFrontmatter: true
  })

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-border/50 px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <Sparkles className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-semibold">{skill.name}</h2>
            <p className="text-sm text-muted-foreground">~/.claude/skills/{skill.id}/</p>
          </div>
        </div>
        {skill.description && (
          <p className="mt-3 text-sm text-muted-foreground">{skill.description}</p>
        )}
      </div>

      <ScrollArea className="flex-1 p-6">
        <div className="space-y-6">
          {/* 文件列表 */}
          <div>
            <h3 className="text-sm font-medium mb-3">文件结构</h3>
            <div className="rounded-lg border border-border/50 bg-muted/30 p-2">
              {(skill.files ?? []).map((file) => (
                <FileTreeItem key={file.path} file={file} />
              ))}
              {(!skill.files || skill.files.length === 0) && (
                <p className="text-sm text-muted-foreground px-2 py-1.5">无文件</p>
              )}
            </div>
          </div>

          {/* SKILL.md 内容 */}
          <div>
            <h3 className="text-sm font-medium mb-3">SKILL.md</h3>
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : html ? (
              <MarkdownContent
                html={html}
                className="prose prose-sm dark:prose-invert max-w-none [&_a]:text-primary [&_a]:underline [&_a:hover]:text-primary/80"
              />
            ) : (
              <pre className="whitespace-pre-wrap text-sm text-foreground/90">
                {processedContent}
              </pre>
            )}
          </div>
        </div>
      </ScrollArea>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────────────────

export function SkillsPanel() {
  const [selectedSkillId, setSelectedSkillId] = useState<string | null>(null)

  const { data: skills = [], isLoading } = useQuery({
    queryKey: ['skills', 'list'],
    queryFn: () => orpc.skills.list.call({})
  })

  return (
    <MasterDetailPanel
      icon={Sparkles}
      title="Claude Skills"
      subtitle="~/.claude/skills/"
      items={skills}
      selectedId={selectedSkillId}
      onSelect={setSelectedSkillId}
      getItemId={(skill) => skill.id}
      renderItem={(skill, isSelected) => <SkillCard skill={skill} isSelected={isSelected} />}
      renderDetail={(skill) => <SkillPreview skill={skill} />}
      isLoading={isLoading}
      emptyMessage="No skills found"
      emptySelectionMessage="Select a skill to preview"
    />
  )
}
