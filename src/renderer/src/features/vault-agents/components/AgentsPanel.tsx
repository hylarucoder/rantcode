/**
 * AgentsPanel Component
 *
 * Panel for managing custom subagents from .claude/agents/ and ~/.claude/agents/
 */

import { useState, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Bot, ChevronRight, Folder, Home, Loader2 } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { orpc } from '@/lib/orpcQuery'
import { renderMarkdownToHtml } from '@/lib/markdown'
import { MarkdownContent } from '@/components/MarkdownContent'
import { useThemeMode } from '@/shared/hooks/use-theme-mode'
import type { AgentInfo } from '@shared/orpc/schemas'

function AgentCard({
  agent,
  isSelected,
  onClick
}: {
  agent: AgentInfo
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
          <Bot className="h-4 w-4 text-primary" />
        </div>
        <div className="min-w-0 flex-1 overflow-hidden">
          <div className="flex items-center gap-1.5 flex-wrap">
            <h3 className="truncate text-sm font-medium">{agent.name}</h3>
            <Badge variant="outline" className="gap-1 text-xs shrink-0">
              {agent.scope === 'project' ? <Folder className="h-3 w-3" /> : <Home className="h-3 w-3" />}
            </Badge>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground ml-auto" />
          </div>
          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
            {agent.description || 'No description'}
          </p>
          {agent.config?.model && (
            <div className="mt-2">
              <Badge variant="secondary" className="text-xs">
                {agent.config.model}
              </Badge>
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}

function AgentPreview({ agent }: { agent: AgentInfo }) {
  const themeMode = useThemeMode()
  const [renderedHtml, setRenderedHtml] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    renderMarkdownToHtml(agent.systemPrompt, themeMode)
      .then((html) => {
        setRenderedHtml(html)
      })
      .catch(() => {
        setRenderedHtml(null)
      })
      .finally(() => {
        setLoading(false)
      })
  }, [agent.systemPrompt, themeMode])

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-border/50 px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <Bot className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-semibold">{agent.name}</h2>
            <p className="text-sm text-muted-foreground">{agent.id}</p>
          </div>
        </div>
        {agent.description && (
          <p className="mt-3 text-sm text-muted-foreground">{agent.description}</p>
        )}

        {/* Config badges */}
        <div className="mt-4 flex flex-wrap gap-2">
          <Badge variant="outline" className="gap-1">
            <Folder className="h-3 w-3" />
            {agent.scope}
          </Badge>
          {agent.config?.model && (
            <Badge variant="secondary">Model: {agent.config.model}</Badge>
          )}
          {agent.config?.permissionMode && (
            <Badge variant="secondary">Permission: {agent.config.permissionMode}</Badge>
          )}
        </div>

        {/* Tools */}
        {agent.config?.tools && agent.config.tools.length > 0 && (
          <div className="mt-4">
            <p className="mb-2 text-xs font-medium text-muted-foreground">Tools:</p>
            <div className="flex flex-wrap gap-1">
              {agent.config.tools.map((tool) => (
                <Badge key={tool} variant="outline" className="text-xs">
                  {tool}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Skills */}
        {agent.config?.skills && agent.config.skills.length > 0 && (
          <div className="mt-3">
            <p className="mb-2 text-xs font-medium text-muted-foreground">Skills:</p>
            <div className="flex flex-wrap gap-1">
              {agent.config.skills.map((skill) => (
                <Badge key={skill} variant="outline" className="text-xs">
                  ✨ {skill}
                </Badge>
              ))}
            </div>
          </div>
        )}
      </div>
      <ScrollArea className="flex-1 p-6">
        <div className="mb-4">
          <h3 className="mb-2 text-sm font-medium">System Prompt</h3>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : renderedHtml ? (
            <MarkdownContent
              html={renderedHtml}
              className="prose prose-sm dark:prose-invert max-w-none [&_a]:text-primary [&_a]:underline [&_a:hover]:text-primary/80"
            />
          ) : (
            <pre className="whitespace-pre-wrap text-sm text-foreground/90">
              {agent.systemPrompt}
            </pre>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}

export function AgentsPanel() {
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null)

  const { data: agents = [], isLoading } = useQuery({
    queryKey: ['agents', 'list'],
    queryFn: () => orpc.agents.list.call({})
  })

  const selectedAgent = agents.find((a) => a.id === selectedAgentId)

  // Group agents by scope
  const projectAgents = agents.filter(a => a.scope === 'project')
  const userAgents = agents.filter(a => a.scope === 'user')

  return (
    <div className="flex h-full overflow-hidden bg-gradient-to-br from-background via-background to-muted/20">
      {/* Left: Agents list */}
      <div className="flex w-80 shrink-0 flex-col border-r border-border/50">
        <div className="flex h-14 items-center gap-3 border-b border-border/50 px-6 bg-background/30 backdrop-blur-sm">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
            <Bot className="h-4 w-4 text-primary" />
          </div>
          <div>
            <h1 className="text-sm font-semibold">SubAgents</h1>
            <p className="text-xs text-muted-foreground">Custom agents</p>
          </div>
        </div>

        <ScrollArea className="flex-1 p-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Bot className="h-6 w-6 animate-pulse text-muted-foreground" />
            </div>
          ) : agents.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              No agents found
              <p className="mt-2 text-xs">
                Create agents in <code>.claude/agents/</code> or <code>~/.claude/agents/</code>
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {projectAgents.length > 0 && (
                <div>
                  <p className="mb-2 px-1 text-xs font-medium text-muted-foreground">
                    Project Agents
                  </p>
                  <div className="flex flex-col gap-3">
                    {projectAgents.map((agent) => (
                      <AgentCard
                        key={agent.id}
                        agent={agent}
                        isSelected={selectedAgentId === agent.id}
                        onClick={() => setSelectedAgentId(agent.id)}
                      />
                    ))}
                  </div>
                </div>
              )}

              {userAgents.length > 0 && (
                <div>
                  <p className="mb-2 px-1 text-xs font-medium text-muted-foreground">
                    User Agents
                  </p>
                  <div className="flex flex-col gap-3">
                    {userAgents.map((agent) => (
                      <AgentCard
                        key={agent.id}
                        agent={agent}
                        isSelected={selectedAgentId === agent.id}
                        onClick={() => setSelectedAgentId(agent.id)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </ScrollArea>
      </div>

      {/* Right: Agent preview */}
      <div className="flex-1">
        {selectedAgent ? (
          <AgentPreview agent={selectedAgent} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center text-muted-foreground">
            <Bot className="h-12 w-12 mb-4 opacity-50" />
            <p className="text-sm">Select an agent to preview</p>
          </div>
        )}
      </div>
    </div>
  )
}
