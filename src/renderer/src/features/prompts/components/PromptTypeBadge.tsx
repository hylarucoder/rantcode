/**
 * PromptTypeBadge Component
 *
 * Displays a badge with icon and color based on prompt type.
 */

import { Youtube, User } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { PromptType } from '@shared/prompts'

interface PromptTypeBadgeProps {
  type: PromptType
}

export function PromptTypeBadge({ type }: PromptTypeBadgeProps) {
  if (type === 'youtube') {
    return (
      <Badge
        variant="outline"
        className="border-red-500/20 bg-red-500/10 text-red-600 dark:text-red-400"
      >
        <Youtube className="mr-1 h-3 w-3" />
        YouTube
      </Badge>
    )
  }

  return (
    <Badge
      variant="outline"
      className="border-blue-500/20 bg-blue-500/10 text-blue-600 dark:text-blue-400"
    >
      <User className="mr-1 h-3 w-3" />
      Personal
    </Badge>
  )
}
