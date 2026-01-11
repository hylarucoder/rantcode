/**
 * AgentsPanel Component
 *
 * Panel for managing custom subagents from .claude/agents/ and ~/.claude/agents/
 * Refactored to use MasterDetailPanel and useMarkdownRenderer
 */

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Bot, ChevronRight, Folder, Home, Loader2 } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { orpc } from '@/lib/orpcQuery'
import { MarkdownContent } from '@/components/MarkdownContent'
import { MasterDetailPanel } from '@/components/layout/MasterDetailPanel'
import { useMarkdownRenderer } from '@/hooks/useMarkdownRenderer'
import type { AgentInfo } from '@shared/orpc/schemas'

// ─────────────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────────────

function AgentCard({ agent, isSelected }: { agent: AgentInfo; isSelected: boolean }) {
  return (
    <Card
      className={cn(
        'cursor-pointer p-3 transition-all hover:bg-accent/50 w-full',
        isSelected && 'border-primary bg-accent'
      )}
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
  const { html, isLoading } = useMarkdownRenderer(agent.systemPrompt)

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
          {agent.config?.model && <Badge variant="secondary">Model: {agent.config.model}</Badge>}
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
              {agent.systemPrompt}
            </pre>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────────────────

export function AgentsPanel() {
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null)

  const { data: agents = [], isLoading } = useQuery({
    queryKey: ['agents', 'list'],
    queryFn: () => orpc.agents.list.call({})
  })

  return (
    <MasterDetailPanel
      icon={Bot}
      title="SubAgents"
      subtitle="Custom agents"
      items={agents}
      selectedId={selectedAgentId}
      onSelect={setSelectedAgentId}
      getItemId={(agent) => agent.id}
      renderItem={(agent, isSelected) => <AgentCard agent={agent} isSelected={isSelected} />}
      renderDetail={(agent) => <AgentPreview agent={agent} />}
      isLoading={isLoading}
      emptyMessage="No agents found"
      emptyHint="Create agents in .claude/agents/ or ~/.claude/agents/"
      emptySelectionMessage="Select an agent to preview"
      groupBy={(agent) => agent.scope}
      groupLabels={{ project: 'Project Agents', user: 'User Agents' }}
    />
  )
}
