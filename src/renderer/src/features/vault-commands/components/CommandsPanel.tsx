/**
 * CommandsPanel Component
 *
 * Panel for viewing custom commands from .claude/commands/ and ~/.claude/commands/
 * Refactored to use MasterDetailPanel and useMarkdownRenderer
 */

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Terminal, ChevronRight, Folder, Home, Loader2 } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { orpc } from '@/lib/orpcQuery'
import { MarkdownContent } from '@/components/MarkdownContent'
import { MasterDetailPanel } from '@/components/layout/MasterDetailPanel'
import { useMarkdownRenderer } from '@/hooks/useMarkdownRenderer'
import type { CommandInfo } from '@shared/orpc/schemas'

// ─────────────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────────────

function CommandCard({ command, isSelected }: { command: CommandInfo; isSelected: boolean }) {
  return (
    <Card
      className={cn(
        'cursor-pointer p-3 transition-all hover:bg-accent/50 w-full',
        isSelected && 'border-primary bg-accent'
      )}
    >
      <div className="flex items-start gap-2">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          <Terminal className="h-4 w-4 text-primary" />
        </div>
        <div className="min-w-0 flex-1 overflow-hidden">
          <div className="flex items-center gap-1.5 flex-wrap">
            <h3 className="truncate text-sm font-medium">{command.name}</h3>
            <Badge variant="outline" className="gap-1 text-xs shrink-0">
              {command.scope === 'project' ? <Folder className="h-3 w-3" /> : <Home className="h-3 w-3" />}
            </Badge>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground ml-auto" />
          </div>
          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
            {command.description || 'No description'}
          </p>
        </div>
      </div>
    </Card>
  )
}

function CommandPreview({ command }: { command: CommandInfo }) {
  const { html, isLoading, processedContent } = useMarkdownRenderer(command.content, {
    stripFrontmatter: true
  })

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-border/50 px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <Terminal className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-semibold">{command.name}</h2>
            <p className="text-sm text-muted-foreground">{command.id}</p>
          </div>
        </div>
        {command.description && (
          <p className="mt-3 text-sm text-muted-foreground">{command.description}</p>
        )}

        {/* Config badges */}
        <div className="mt-4 flex flex-wrap gap-2">
          <Badge variant="outline" className="gap-1">
            <Folder className="h-3 w-3" />
            {command.scope}
          </Badge>
        </div>

        {/* Argument hint */}
        {command.argumentHint && (
          <div className="mt-4">
            <p className="mb-2 text-xs font-medium text-muted-foreground">Arguments:</p>
            <code className="text-xs bg-muted px-2 py-1 rounded">{command.argumentHint}</code>
          </div>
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

export function CommandsPanel() {
  const [selectedCommandId, setSelectedCommandId] = useState<string | null>(null)

  const { data: commands = [], isLoading } = useQuery({
    queryKey: ['commands', 'list'],
    queryFn: () => orpc.commands.list.call({})
  })

  return (
    <MasterDetailPanel
      icon={Terminal}
      title="Commands"
      subtitle="Custom commands"
      items={commands}
      selectedId={selectedCommandId}
      onSelect={setSelectedCommandId}
      getItemId={(cmd) => cmd.id}
      renderItem={(cmd, isSelected) => <CommandCard command={cmd} isSelected={isSelected} />}
      renderDetail={(cmd) => <CommandPreview command={cmd} />}
      isLoading={isLoading}
      emptyMessage="No commands found"
      emptyHint="Create commands in .claude/commands/ or ~/.claude/commands/"
      emptySelectionMessage="Select a command to preview"
      groupBy={(cmd) => cmd.scope}
      groupLabels={{ project: 'Project Commands', user: 'User Commands' }}
    />
  )
}
