import { memo } from 'react'
import { cn } from '@/lib/utils'
import { CopyButton } from '@/components/ui/copy-button'
import { MessageTimestamp } from './MessageTimestamp'

interface AssistantMessageBubbleProps {
  text: string
  vaultId: string
  timestamp?: number
}

export const AssistantMessageBubble = memo(function AssistantMessageBubble({
  text,
  vaultId,
  timestamp
}: AssistantMessageBubbleProps) {
  return (
    <div className={cn('flex justify-start group')}>
      <div className="flex flex-col items-start gap-0.5 max-w-[80%]">
        <div className="flex items-center gap-1.5">
          <div
            className={cn(
              'whitespace-pre-wrap rounded-xl px-3 py-1.5 text-sm bg-card text-card-foreground'
            )}
          >
            {text}
          </div>
          <CopyButton text={text} title="复制消息" />
        </div>
        <MessageTimestamp timestamp={timestamp} vaultId={vaultId} className="ml-1" />
      </div>
    </div>
  )
})
