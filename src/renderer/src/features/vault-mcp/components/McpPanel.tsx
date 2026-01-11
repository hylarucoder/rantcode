/**
 * McpPanel Component
 *
 * Panel for managing MCP (Model Context Protocol) servers
 */

import { useState } from 'react'
import { PanelGroup, Panel, PanelResizeHandle } from 'react-resizable-panels'
import { useQuery } from '@tanstack/react-query'
import { Plug, ChevronRight, Folder, Home, Terminal, Globe, Check, X, Loader2 } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { orpc } from '@/lib/orpcQuery'
import type { McpServerInfo } from '@shared/orpc/schemas'

function McpServerCard({
  server,
  isSelected,
  onClick
}: {
  server: McpServerInfo
  isSelected: boolean
  onClick: () => void
}) {
  const getStatusIcon = () => {
    switch (server.status) {
      case 'connected':
        return <Check className="h-3 w-3 text-green-500" />
      case 'connecting':
        return <Loader2 className="h-3 w-3 animate-spin text-yellow-500" />
      case 'error':
        return <X className="h-3 w-3 text-red-500" />
      default:
        return null
    }
  }

  return (
    <Card
      className={cn(
        'cursor-pointer p-4 transition-all hover:bg-accent/50',
        isSelected && 'border-primary bg-accent'
      )}
      onClick={onClick}
    >
      <div className="flex items-start gap-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          {server.transport === 'stdio' ? (
            <Terminal className="h-4 w-4 text-primary" />
          ) : (
            <Globe className="h-4 w-4 text-primary" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-medium">{server.name}</h3>
            <Badge variant="outline" className="gap-1 text-xs">
              {server.scope === 'project' ? <Folder className="h-3 w-3" /> : <Home className="h-3 w-3" />}
              {server.scope}
            </Badge>
            {getStatusIcon()}
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </div>
          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
            {server.description || server.transport}
          </p>
          <div className="mt-2 flex gap-1">
            <Badge variant="secondary" className="text-xs">
              {server.transport}
            </Badge>
            {server.command && (
              <Badge variant="outline" className="text-xs">
                {server.command}
              </Badge>
            )}
            {server.url && (
              <Badge variant="outline" className="text-xs">
                {server.url}
              </Badge>
            )}
          </div>
        </div>
      </div>
    </Card>
  )
}

function McpServerPreview({ server }: { server: McpServerInfo }) {
  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-border/50 px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            {server.transport === 'stdio' ? (
              <Terminal className="h-5 w-5 text-primary" />
            ) : (
              <Globe className="h-5 w-5 text-primary" />
            )}
          </div>
          <div>
            <h2 className="text-lg font-semibold">{server.name}</h2>
            <p className="text-sm text-muted-foreground">{server.id}</p>
          </div>
        </div>
        {server.description && (
          <p className="mt-3 text-sm text-muted-foreground">{server.description}</p>
        )}

        {/* Config badges */}
        <div className="mt-4 flex flex-wrap gap-2">
          <Badge variant="outline" className="gap-1">
            {server.scope === 'project' ? <Folder className="h-3 w-3" /> : <Home className="h-3 w-3" />}
            {server.scope}
          </Badge>
          <Badge variant="secondary">
            {server.transport === 'stdio' ? <Terminal className="h-3 w-3 mr-1" /> : <Globe className="h-3 w-3 mr-1" />}
            {server.transport}
          </Badge>
          <Badge variant={server.status === 'connected' ? 'default' : 'secondary'}>
            {server.status || 'disconnected'}
          </Badge>
        </div>

        {/* Transport details */}
        <div className="mt-4 rounded-lg bg-muted/50 p-4">
          <p className="mb-2 text-xs font-medium text-muted-foreground">Configuration</p>
          {server.transport === 'stdio' ? (
            <div className="space-y-1 text-sm">
              <p><span className="font-medium">Command:</span> <code className="rounded bg-background px-1 py-0.5">{server.command || 'N/A'}</code></p>
              {server.args && server.args.length > 0 && (
                <p><span className="font-medium">Args:</span> <code className="rounded bg-background px-1 py-0.5">{server.args.join(' ')}</code></p>
              )}
            </div>
          ) : (
            <div className="space-y-1 text-sm">
              <p><span className="font-medium">URL:</span> <code className="rounded bg-background px-1 py-0.5">{server.url || 'N/A'}</code></p>
            </div>
          )}
        </div>

        {/* Tools */}
        {server.tools && server.tools.length > 0 && (
          <div className="mt-4">
            <p className="mb-2 text-sm font-medium">Available Tools ({server.tools.length})</p>
            <div className="max-h-48 overflow-y-auto rounded-lg bg-muted/50 p-3">
              <div className="flex flex-col gap-2">
                {server.tools.map((tool) => (
                  <div key={tool.name} className="text-sm">
                    <p className="font-medium">{tool.name}</p>
                    {tool.description && (
                      <p className="text-xs text-muted-foreground">{tool.description}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Resources */}
        {server.resources && server.resources.length > 0 && (
          <div className="mt-4">
            <p className="mb-2 text-sm font-medium">Available Resources ({server.resources.length})</p>
            <div className="max-h-48 overflow-y-auto rounded-lg bg-muted/50 p-3">
              <div className="flex flex-col gap-2">
                {server.resources.map((resource) => (
                  <div key={resource.uri} className="text-sm">
                    <p className="font-medium">{resource.name}</p>
                    <p className="text-xs text-muted-foreground font-mono">{resource.uri}</p>
                    {resource.description && (
                      <p className="text-xs text-muted-foreground">{resource.description}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="border-b border-border/50 px-6 py-3">
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={server.status === 'connecting'}>
            {server.status === 'connected' ? 'Disconnect' : 'Connect'}
          </Button>
          <Button variant="outline" size="sm" disabled>
            Test Connection
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1 p-6">
        <div className="text-sm text-muted-foreground">
          <p>MCP server configuration is stored in:</p>
          <ul className="mt-2 list-inside list-disc space-y-1">
            <li>Project: <code>.claude/mcp.json</code></li>
            <li>User: <code>~/.config/claude/mcp.json</code></li>
          </ul>
        </div>
      </ScrollArea>
    </div>
  )
}

export function McpPanel() {
  const [selectedServerId, setSelectedServerId] = useState<string | null>(null)

  const { data: servers = [], isLoading } = useQuery({
    queryKey: ['mcp', 'list'],
    queryFn: () => orpc.mcp.list.call({})
  })

  const selectedServer = servers.find((s) => s.id === selectedServerId)

  // Group servers by scope
  const projectServers = servers.filter(s => s.scope === 'project')
  const userServers = servers.filter(s => s.scope === 'user')

  return (
    <PanelGroup direction="horizontal" className="h-full bg-gradient-to-br from-background via-background to-muted/20">
      {/* Left: Servers list */}
      <Panel defaultSize={30} minSize={20} className="flex flex-col border-r border-border/50">
        <div className="flex h-14 items-center gap-3 border-b border-border/50 px-6 bg-background/30 backdrop-blur-sm">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
            <Plug className="h-4 w-4 text-primary" />
          </div>
          <div>
            <h1 className="text-sm font-semibold">MCP Servers</h1>
            <p className="text-xs text-muted-foreground">Model Context Protocol</p>
          </div>
        </div>

        <ScrollArea className="flex-1 p-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Plug className="h-6 w-6 animate-pulse text-muted-foreground" />
            </div>
          ) : servers.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              No MCP servers found
              <p className="mt-2 text-xs">
                Configure servers in <code>.claude/mcp.json</code> or <code>~/.config/claude/mcp.json</code>
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {projectServers.length > 0 && (
                <div>
                  <p className="mb-2 px-1 text-xs font-medium text-muted-foreground">
                    Project Servers
                  </p>
                  <div className="flex flex-col gap-3">
                    {projectServers.map((server) => (
                      <McpServerCard
                        key={server.id}
                        server={server}
                        isSelected={selectedServerId === server.id}
                        onClick={() => setSelectedServerId(server.id)}
                      />
                    ))}
                  </div>
                </div>
              )}

              {userServers.length > 0 && (
                <div>
                  <p className="mb-2 px-1 text-xs font-medium text-muted-foreground">
                    User Servers
                  </p>
                  <div className="flex flex-col gap-3">
                    {userServers.map((server) => (
                      <McpServerCard
                        key={server.id}
                        server={server}
                        isSelected={selectedServerId === server.id}
                        onClick={() => setSelectedServerId(server.id)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </ScrollArea>
      </Panel>

      <PanelResizeHandle className="w-px bg-border/70 hover:bg-primary/50 data-[resize-handle-active]:bg-primary" />

      {/* Right: Server preview */}
      <Panel defaultSize={70} minSize={40}>
        {selectedServer ? (
          <McpServerPreview server={selectedServer} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center text-muted-foreground">
            <Plug className="h-12 w-12 mb-4 opacity-50" />
            <p className="text-sm">Select an MCP server to view details</p>
          </div>
        )}
      </Panel>
    </PanelGroup>
  )
}
