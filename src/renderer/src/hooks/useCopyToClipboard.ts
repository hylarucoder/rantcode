import { useState, useCallback } from 'react'
import { toast } from 'sonner'

const COPY_SUCCESS_DURATION_MS = 2000

/**
 * Hook for handling copy to clipboard with toast feedback.
 * Automatically shows success/error toasts and resets the copied state.
 */
export function useCopyToClipboard(options?: {
  onSuccess?: () => void
  onError?: () => void
}) {
  const [copied, setCopied] = useState(false)

  const copy = useCallback(
    async (text: string) => {
      if (!text) return false
      try {
        await navigator.clipboard.writeText(text)
        setCopied(true)
        toast.success('已复制到剪贴板')
        setTimeout(() => setCopied(false), COPY_SUCCESS_DURATION_MS)
        options?.onSuccess?.()
        return true
      } catch {
        toast.error('复制失败')
        options?.onError?.()
        return false
      }
    },
    [options]
  )

  return { copied, copy }
}
