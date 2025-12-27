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
      <Badge variant="outline" className="border-red-200 bg-red-50 text-red-700">
        <Youtube className="mr-1 h-3 w-3" />
        YouTube
      </Badge>
    )
  }

  return (
    <Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700">
      <User className="mr-1 h-3 w-3" />
      Personal
    </Badge>
  )
}
