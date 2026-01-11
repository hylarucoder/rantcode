/**
 * PlaybooksPanel Component
 *
 * Panel for viewing and running Playbooks
 * Refactored to use MasterDetailPanel
 */

import { useState } from 'react'
import { Play, ChevronRight, Search, BookOpen } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import { PLAYBOOKS, type PlaybookDefinition } from '@shared/playbooks'
import { useQuickAssistantStore } from '@/features/quick-assistant'
import { useActiveVaultId } from '@/app/hooks'
import { MasterDetailPanel } from '@/components/layout/MasterDetailPanel'

// ─────────────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────────────

function PlaybookCard({ playbook, isSelected }: { playbook: PlaybookDefinition; isSelected: boolean }) {
    return (
        <Card
            className={cn(
                'cursor-pointer p-3 transition-all hover:bg-accent/50 overflow-hidden',
                isSelected && 'border-primary bg-accent'
            )}
        >
            <div className="flex items-start gap-2 overflow-hidden">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                    <Search className="h-3.5 w-3.5 text-primary" />
                </div>
                <div className="min-w-0 flex-1 overflow-hidden">
                    <h3 className="truncate text-sm font-medium">{playbook.name}</h3>
                    <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground break-words">
                        {playbook.description}
                    </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 self-center text-muted-foreground" />
            </div>
        </Card>
    )
}

function PlaybookPreview({
    playbook,
    onRun
}: {
    playbook: PlaybookDefinition
    onRun: () => void
}) {
    return (
        <div className="flex h-full flex-col">
            <div className="border-b border-border/50 px-6 py-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                            <Search className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                            <h2 className="text-lg font-semibold">{playbook.name}</h2>
                            <p className="text-sm text-muted-foreground">{playbook.id}</p>
                        </div>
                    </div>
                    <Button onClick={onRun} size="sm" className="gap-2">
                        <Play className="h-4 w-4" />
                        Run
                    </Button>
                </div>
                <p className="mt-3 text-sm text-muted-foreground">{playbook.description}</p>
            </div>
            <ScrollArea className="flex-1 p-6">
                <div className="space-y-4">
                    <div>
                        <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                            Prompt Template
                        </h3>
                        <pre className="whitespace-pre-wrap rounded-md bg-muted/50 p-3 text-xs font-mono">
                            {playbook.promptTemplate}
                        </pre>
                    </div>
                    {playbook.allowedTools && playbook.allowedTools.length > 0 && (
                        <div>
                            <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                                Allowed Tools
                            </h3>
                            <div className="flex flex-wrap gap-1.5">
                                {playbook.allowedTools.map((tool) => (
                                    <span
                                        key={tool}
                                        className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary"
                                    >
                                        {tool}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}
                    {playbook.agents && Object.keys(playbook.agents).length > 0 && (
                        <div>
                            <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                                Subagents
                            </h3>
                            <div className="space-y-2">
                                {Object.entries(playbook.agents).map(([id, agent]) => (
                                    <div key={id} className="rounded-md border border-border/50 p-2">
                                        <div className="text-sm font-medium">{id}</div>
                                        <div className="text-xs text-muted-foreground">{agent.description}</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </ScrollArea>
        </div>
    )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────────────────

export function PlaybooksPanel() {
    const [selectedPlaybookId, setSelectedPlaybookId] = useState<string | null>(null)

    const vaultId = useActiveVaultId()
    const openQuickAssistant = useQuickAssistantStore((s) => s.open)
    const setSelectedProjectId = useQuickAssistantStore((s) => s.setSelectedProjectId)
    const setInitialPrompt = useQuickAssistantStore((s) => s.setInitialPrompt)

    const selectedPlaybook = PLAYBOOKS.find((p) => p.id === selectedPlaybookId)

    const handleRun = () => {
        if (!selectedPlaybook) return

        if (!vaultId) {
            toast.error('Please select a project first')
            return
        }

        // Build prompt from template
        const prompt = selectedPlaybook.promptTemplate.replace('{{directory}}', '.')

        // Set up QuickAssistant and open it
        setSelectedProjectId(vaultId)
        setInitialPrompt(prompt)
        openQuickAssistant()
    }

    return (
        <MasterDetailPanel
            icon={BookOpen}
            title="Playbooks"
            subtitle="Structured Tasks"
            items={PLAYBOOKS}
            selectedId={selectedPlaybookId}
            onSelect={setSelectedPlaybookId}
            getItemId={(playbook) => playbook.id}
            renderItem={(playbook, isSelected) => (
                <PlaybookCard playbook={playbook} isSelected={isSelected} />
            )}
            renderDetail={(playbook) => <PlaybookPreview playbook={playbook} onRun={handleRun} />}
            emptyMessage="No playbooks available"
            emptySelectionMessage="Select a playbook to preview"
        />
    )
}
