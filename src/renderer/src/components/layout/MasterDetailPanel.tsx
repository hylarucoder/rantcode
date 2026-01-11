/**
 * MasterDetailPanel Component
 *
 * A generic master-detail layout with resizable panels.
 * Used by Skills, Agents, Commands, Playbooks panels etc.
 */

import { ReactNode } from 'react'
import { PanelGroup, Panel, PanelResizeHandle } from 'react-resizable-panels'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'
import type { LucideIcon } from 'lucide-react'

// ─────────────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────────────

export interface PanelHeaderProps {
    icon: LucideIcon
    title: string
    subtitle?: string
    actions?: ReactNode
}

export function PanelHeader({ icon: Icon, title, subtitle, actions }: PanelHeaderProps) {
    return (
        <div className="flex h-14 items-center gap-3 border-b border-border/50 px-4 bg-background/30 backdrop-blur-sm">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                <Icon className="h-4 w-4 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
                <h1 className="text-sm font-semibold truncate">{title}</h1>
                {subtitle && <p className="text-xs text-muted-foreground truncate">{subtitle}</p>}
            </div>
            {actions}
        </div>
    )
}

export interface EmptyStateProps {
    icon: LucideIcon
    message: string
    hint?: string
}

export function EmptyState({ icon: Icon, message, hint }: EmptyStateProps) {
    return (
        <div className="flex h-full flex-col items-center justify-center text-muted-foreground">
            <Icon className="h-12 w-12 mb-4 opacity-50" />
            <p className="text-sm">{message}</p>
            {hint && <p className="mt-2 text-xs">{hint}</p>}
        </div>
    )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────────────────

export interface MasterDetailPanelProps<T> {
    /** Icon for the panel header */
    icon: LucideIcon
    /** Panel title */
    title: string
    /** Panel subtitle */
    subtitle?: string
    /** Header actions (buttons, etc.) */
    headerActions?: ReactNode
    /** List of items to display */
    items: T[]
    /** Currently selected item ID */
    selectedId: string | null
    /** Callback when an item is selected */
    onSelect: (id: string) => void
    /** Get the ID of an item */
    getItemId: (item: T) => string
    /** Render a list item card */
    renderItem: (item: T, isSelected: boolean) => ReactNode
    /** Render the detail view for selected item */
    renderDetail: (item: T) => ReactNode
    /** Loading state */
    isLoading?: boolean
    /** Loading indicator component */
    loadingIndicator?: ReactNode
    /** Empty list message */
    emptyMessage?: string
    /** Empty list hint */
    emptyHint?: string
    /** Empty selection message */
    emptySelectionMessage?: string
    /** Master panel default size (percentage) */
    masterSize?: number
    /** Master panel minimum size (percentage) */
    masterMinSize?: number
    /** Detail panel minimum size (percentage) */
    detailMinSize?: number
    /** Optional grouping function for items */
    groupBy?: (item: T) => string
    /** Labels for groups (when using groupBy) */
    groupLabels?: Record<string, string>
    /** Additional class for the container */
    className?: string
}

export function MasterDetailPanel<T>({
    icon,
    title,
    subtitle,
    headerActions,
    items,
    selectedId,
    onSelect,
    getItemId,
    renderItem,
    renderDetail,
    isLoading = false,
    loadingIndicator,
    emptyMessage = 'No items found',
    emptyHint,
    emptySelectionMessage = 'Select an item to preview',
    masterSize = 30,
    masterMinSize = 20,
    detailMinSize = 40,
    groupBy,
    groupLabels = {},
    className
}: MasterDetailPanelProps<T>) {
    const selectedItem = items.find((item) => getItemId(item) === selectedId)

    // Group items if groupBy is provided
    const groupedItems = groupBy
        ? items.reduce(
            (acc, item) => {
                const group = groupBy(item)
                if (!acc[group]) acc[group] = []
                acc[group].push(item)
                return acc
            },
            {} as Record<string, T[]>
        )
        : null

    const Icon = icon

    return (
        <PanelGroup
            direction="horizontal"
            className={cn('h-full bg-gradient-to-br from-background via-background to-muted/20', className)}
        >
            {/* Master Panel */}
            <Panel
                defaultSize={masterSize}
                minSize={masterMinSize}
                className="flex flex-col border-r border-border/50"
            >
                <PanelHeader icon={icon} title={title} subtitle={subtitle} actions={headerActions} />

                <ScrollArea className="flex-1 p-3">
                    {isLoading ? (
                        <div className="flex items-center justify-center py-8">
                            {loadingIndicator ?? <Icon className="h-6 w-6 animate-pulse text-muted-foreground" />}
                        </div>
                    ) : items.length === 0 ? (
                        <div className="py-8 text-center text-sm text-muted-foreground">
                            {emptyMessage}
                            {emptyHint && <p className="mt-2 text-xs">{emptyHint}</p>}
                        </div>
                    ) : groupedItems ? (
                        <div className="flex flex-col gap-4">
                            {Object.entries(groupedItems).map(([group, groupItems]) => (
                                <div key={group}>
                                    <p className="mb-2 px-1 text-xs font-medium text-muted-foreground">
                                        {groupLabels[group] || group}
                                    </p>
                                    <div className="flex flex-col gap-3">
                                        {groupItems.map((item) => (
                                            <div key={getItemId(item)} onClick={() => onSelect(getItemId(item))}>
                                                {renderItem(item, selectedId === getItemId(item))}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="flex flex-col gap-3">
                            {items.map((item) => (
                                <div key={getItemId(item)} onClick={() => onSelect(getItemId(item))}>
                                    {renderItem(item, selectedId === getItemId(item))}
                                </div>
                            ))}
                        </div>
                    )}
                </ScrollArea>
            </Panel>

            <PanelResizeHandle className="w-px bg-border/70 hover:bg-primary/50 data-[resize-handle-active]:bg-primary" />

            {/* Detail Panel */}
            <Panel defaultSize={100 - masterSize} minSize={detailMinSize}>
                {selectedItem ? renderDetail(selectedItem) : <EmptyState icon={icon} message={emptySelectionMessage} />}
            </Panel>
        </PanelGroup>
    )
}
