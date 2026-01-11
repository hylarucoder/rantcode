import { forwardRef } from 'react'
import { cn } from '@/lib/utils'
import { Sparkles, Terminal } from 'lucide-react'
import type { SlashCommand } from '../../hooks/useSlashCommands'

interface SlashCommandMenuProps {
    suggestions: SlashCommand[]
    activeIndex: number
    onSelect: (cmd: SlashCommand) => void
}

export const SlashCommandMenu = forwardRef<HTMLDivElement, SlashCommandMenuProps>(
    ({ suggestions, activeIndex, onSelect }, ref) => {
        if (suggestions.length === 0) return null

        return (
            <div
                ref={ref}
                className="absolute left-2 right-2 bottom-full z-20 mb-2 max-h-[220px] overflow-y-auto rounded-lg border border-border/70 bg-popover p-1 text-popover-foreground shadow-lg"
            >
                {suggestions.map((cmd, idx) => (
                    <button
                        key={cmd.id}
                        type="button"
                        onMouseDown={(e) => {
                            e.preventDefault()
                            onSelect(cmd)
                        }}
                        className={cn(
                            'flex w-full items-start gap-2 rounded-md px-2 py-2 text-left hover:bg-accent',
                            idx === activeIndex ? 'bg-accent text-accent-foreground' : ''
                        )}
                    >
                        <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-primary/10">
                            {cmd.type === 'skill' ? (
                                <Sparkles className="h-3.5 w-3.5 text-primary" />
                            ) : (
                                <Terminal className="h-3.5 w-3.5 text-primary" />
                            )}
                        </div>
                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                                <span className="text-sm font-medium">/{cmd.name}</span>
                                <span className="text-[10px] text-muted-foreground">
                                    {cmd.type === 'skill' ? 'skill' : 'command'}
                                </span>
                            </div>
                            {cmd.description && (
                                <p className="mt-0.5 truncate text-xs text-muted-foreground">{cmd.description}</p>
                            )}
                        </div>
                    </button>
                ))}
            </div>
        )
    }
)

SlashCommandMenu.displayName = 'SlashCommandMenu'
