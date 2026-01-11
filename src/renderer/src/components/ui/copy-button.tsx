/**
 * CopyButton Component
 *
 * Reusable copy-to-clipboard button with visual feedback.
 * Shows checkmark on successful copy.
 */

import { Copy, Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useCopyToClipboard } from '@/hooks/useCopyToClipboard'

export interface CopyButtonProps {
    /** Text to copy to clipboard */
    text: string
    /** Additional CSS classes */
    className?: string
    /** Button title for accessibility */
    title?: string
    /** Icon size class, defaults to 'size-3' */
    iconSize?: string
}

export function CopyButton({
    text,
    className,
    title = '复制',
    iconSize = 'size-3'
}: CopyButtonProps) {
    const { copied, copy } = useCopyToClipboard()

    return (
        <button
            type="button"
            onClick={() => void copy(text)}
            className={cn(
                'opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-muted',
                className
            )}
            title={title}
        >
            {copied ? (
                <Check className={cn(iconSize, 'text-green-500')} />
            ) : (
                <Copy className={cn(iconSize, 'text-muted-foreground')} />
            )}
        </button>
    )
}
