import { memo } from 'react'
import { cn } from '@/lib/utils'
import { CopyButton } from '@/components/ui/copy-button'
import { MessageTimestamp } from './MessageTimestamp'

interface UserMessageBubbleProps {
  text: string
  vaultId: string
  timestamp?: number
}

export const UserMessageBubble = memo(function UserMessageBubble({
  text,
  vaultId,
  timestamp
}: UserMessageBubbleProps) {
  return (
    <div className={cn('flex justify-end group')}>
      <div className="flex flex-col items-end gap-0.5 max-w-[80%]">
        <div className="flex items-center gap-1.5">
          <CopyButton text={text} title="复制消息" />
          <div
            className={cn(
              'whitespace-pre-wrap rounded-xl px-3 py-1.5 text-sm bg-primary text-primary-foreground'
            )}
          >
            {text}
          </div>
        </div>
        <MessageTimestamp timestamp={timestamp} vaultId={vaultId} className="mr-1" />
      </div>
    </div>
  )
})
