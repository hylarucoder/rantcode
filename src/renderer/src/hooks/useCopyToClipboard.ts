import { useState, useCallback, useRef, useEffect } from 'react'

const COPY_SUCCESS_DURATION_MS = 2000

/**
 * Hook for handling copy to clipboard with visual feedback.
 * Shows a checkmark state for 2 seconds after successful copy.
 */
export function useCopyToClipboard(options?: { onSuccess?: () => void; onError?: () => void }) {
  const [copied, setCopied] = useState(false)

  // Use ref to keep stable callback references
  const optionsRef = useRef(options)
  useEffect(() => {
    optionsRef.current = options
  }, [options])

  const copy = useCallback(async (text: string) => {
    if (!text) return false
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), COPY_SUCCESS_DURATION_MS)
      optionsRef.current?.onSuccess?.()
      return true
    } catch {
      optionsRef.current?.onError?.()
      return false
    }
  }, [])

  return { copied, copy }
}
