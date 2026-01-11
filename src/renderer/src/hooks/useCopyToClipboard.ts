import { useState, useCallback } from 'react'

const COPY_SUCCESS_DURATION_MS = 2000

/**
 * Hook for handling copy to clipboard with visual feedback.
 * Shows a checkmark state for 2 seconds after successful copy.
 */
export function useCopyToClipboard(options?: { onSuccess?: () => void; onError?: () => void }) {
  const [copied, setCopied] = useState(false)

  const copy = useCallback(
    async (text: string) => {
      if (!text) return false
      try {
        await navigator.clipboard.writeText(text)
        setCopied(true)
        setTimeout(() => setCopied(false), COPY_SUCCESS_DURATION_MS)
        options?.onSuccess?.()
        return true
      } catch {
        options?.onError?.()
        return false
      }
    },
    [options]
  )

  return { copied, copy }
}

