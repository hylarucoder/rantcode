import { cn } from '@/lib/utils'
import { FS_BASE_KEYS } from '@shared/constants'

interface MentionMenuProps {
    suggestions: string[]
    activeIndex: number
    onSelect: (path: string) => void
}

export function MentionMenu({ suggestions, activeIndex, onSelect }: MentionMenuProps) {
    if (suggestions.length === 0) return null

    return (
        <div className="absolute left-2 right-2 bottom-full z-20 mb-2 max-h-56 overflow-auto rounded-lg border border-border/70 bg-popover p-1 text-popover-foreground shadow-lg">
            {suggestions.map((p, idx) => (
                <button
                    key={p}
                    type="button"
                    onMouseDown={(e) => {
                        e.preventDefault()
                        onSelect(p)
                    }}
                    className={cn(
                        'w-full truncate rounded-md px-2 py-1.5 text-left text-xs hover:bg-accent',
                        idx === activeIndex ? 'bg-accent text-accent-foreground' : ''
                    )}
                >
                    @{FS_BASE_KEYS.RANTNOTE}/{p}
                </button>
            ))}
        </div>
    )
}
