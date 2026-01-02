/**
 * CommandsPanel Component
 *
 * Panel for viewing custom commands from .claude/commands/ and ~/.claude/commands/
 */

import { useState, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Terminal, ChevronRight, Folder, Home } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { orpc } from '@/lib/orpcQuery'
import { renderMarkdownToHtml, stripFrontmatter } from '@/lib/markdown'
import { MarkdownContent } from '@/components/MarkdownContent'
import { useThemeMode } from '@/shared/hooks/use-theme-mode'
import type { CommandInfo } from '@shared/orpc/schemas'

function CommandCard({
  command,
  isSelected,
  onClick
}: {
  command: CommandInfo
  isSelected: boolean
  onClick: () => void
}) {
  return (
    <Card
      className={cn(
        'cursor-pointer p-3 transition-all hover:bg-accent/50 w-full',
        isSelected && 'border-primary bg-accent'
      )}
      onClick={onClick}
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
  const themeMode = useThemeMode()
  const [renderedHtml, setRenderedHtml] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    // Remove frontmatter and render markdown
    const contentWithoutFrontmatter = stripFrontmatter(command.content)
    renderMarkdownToHtml(contentWithoutFrontmatter, themeMode)
      .then((html) => {
        setRenderedHtml(html)
      })
      .catch(() => {
        setRenderedHtml(null)
      })
      .finally(() => {
        setLoading(false)
      })
  }, [command.content, themeMode])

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
            <code className="text-xs bg-muted px-2 py-1 rounded">
              {command.argumentHint}
            </code>
          </div>
        )}
      </div>
      <ScrollArea className="flex-1 p-6">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </div>
        ) : renderedHtml ? (
          <MarkdownContent
            html={renderedHtml}
            className="prose prose-sm dark:prose-invert max-w-none [&_a]:text-primary [&_a]:underline [&_a:hover]:text-primary/80"
          />
        ) : (
          <pre className="whitespace-pre-wrap text-sm text-foreground/90">
            {stripFrontmatter(command.content)}
          </pre>
        )}
      </ScrollArea>
    </div>
  )
}

export function CommandsPanel() {
  const [selectedCommandId, setSelectedCommandId] = useState<string | null>(null)

  const { data: commands = [], isLoading } = useQuery({
    queryKey: ['commands', 'list'],
    queryFn: () => orpc.commands.list.call({})
  })

  const selectedCommand = commands.find((c) => c.id === selectedCommandId)

  // Group commands by scope
  const projectCommands = commands.filter(c => c.scope === 'project')
  const userCommands = commands.filter(c => c.scope === 'user')

  return (
    <div className="flex h-full overflow-hidden bg-gradient-to-br from-background via-background to-muted/20">
      {/* Left: Commands list */}
      <div className="flex w-80 shrink-0 flex-col border-r border-border/50">
        <div className="flex h-14 items-center gap-3 border-b border-border/50 px-6 bg-background/30 backdrop-blur-sm">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
            <Terminal className="h-4 w-4 text-primary" />
          </div>
          <div>
            <h1 className="text-sm font-semibold">Commands</h1>
            <p className="text-xs text-muted-foreground">Custom commands</p>
          </div>
        </div>

        <ScrollArea className="flex-1 p-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Terminal className="h-6 w-6 animate-pulse text-muted-foreground" />
            </div>
          ) : commands.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              No commands found
              <p className="mt-2 text-xs">
                Create commands in <code>.claude/commands/</code> or <code>~/.claude/commands/</code>
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {projectCommands.length > 0 && (
                <div>
                  <p className="mb-2 px-1 text-xs font-medium text-muted-foreground">
                    Project Commands
                  </p>
                  <div className="flex flex-col gap-3">
                    {projectCommands.map((command) => (
                      <CommandCard
                        key={command.id}
                        command={command}
                        isSelected={selectedCommandId === command.id}
                        onClick={() => setSelectedCommandId(command.id)}
                      />
                    ))}
                  </div>
                </div>
              )}

              {userCommands.length > 0 && (
                <div>
                  <p className="mb-2 px-1 text-xs font-medium text-muted-foreground">
                    User Commands
                  </p>
                  <div className="flex flex-col gap-3">
                    {userCommands.map((command) => (
                      <CommandCard
                        key={command.id}
                        command={command}
                        isSelected={selectedCommandId === command.id}
                        onClick={() => setSelectedCommandId(command.id)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </ScrollArea>
      </div>

      {/* Right: Command preview */}
      <div className="flex-1">
        {selectedCommand ? (
          <CommandPreview command={selectedCommand} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center text-muted-foreground">
            <Terminal className="h-12 w-12 mb-4 opacity-50" />
            <p className="text-sm">Select a command to preview</p>
          </div>
        )}
      </div>
    </div>
  )
}
