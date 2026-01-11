/**
 * SkillsPanel Component
 *
 * Panel for viewing Claude Code skills from ~/.claude/skills/
 * Refactored to use MasterDetailPanel and useMarkdownRenderer
 */

import { Sparkles, ChevronRight, Loader2 } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'
import { orpc } from '@/lib/orpcQuery'
import { MarkdownContent } from '@/components/MarkdownContent'
import { MasterDetailPanel } from '@/components/layout/MasterDetailPanel'
import { useMarkdownRenderer } from '@/hooks/useMarkdownRenderer'
import { useState } from 'react'
import type { SkillInfo } from '@shared/orpc/schemas'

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
          <p className="mt-0.5 line-clamp-3 text-xs text-muted-foreground break-words">
            {skill.description || 'No description'}
          </p>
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
            <p className="text-sm text-muted-foreground">{skill.id}</p>
          </div>
        </div>
        {skill.description && (
          <p className="mt-3 text-sm text-muted-foreground">{skill.description}</p>
        )}
      </div>
      <ScrollArea className="flex-1 p-6">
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
          <pre className="whitespace-pre-wrap text-sm text-foreground/90">{processedContent}</pre>
        )}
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
