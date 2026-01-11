import { useState, useCallback } from 'react'

/**
 * Unified state management for dropdown menus (@ mention, / slash, etc.)
 *
 * Encapsulates the common pattern of open/close, query, and active index.
 */
export interface MenuState {
  isOpen: boolean
  query: string
  activeIndex: number
  open: (initialQuery?: string) => void
  close: () => void
  setQuery: (q: string) => void
  setActiveIndex: React.Dispatch<React.SetStateAction<number>>
  navigateUp: () => void
  navigateDown: (maxIndex: number) => void
  reset: () => void
}

export function useMenuState(): MenuState {
  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const open = useCallback((initialQuery = '') => {
    setIsOpen(true)
    setQuery(initialQuery)
    setActiveIndex(0)
  }, [])

  const close = useCallback(() => {
    setIsOpen(false)
    setQuery('')
    setActiveIndex(0)
  }, [])

  const reset = useCallback(() => {
    setIsOpen(false)
    setQuery('')
    setActiveIndex(0)
  }, [])

  const navigateUp = useCallback(() => {
    setActiveIndex((i) => Math.max(0, i - 1))
  }, [])

  const navigateDown = useCallback((maxIndex: number) => {
    setActiveIndex((i) => Math.min(i + 1, Math.max(0, maxIndex)))
  }, [])

  return {
    isOpen,
    query,
    activeIndex,
    open,
    close,
    setQuery,
    setActiveIndex,
    navigateUp,
    navigateDown,
    reset
  }
}
