import { act, renderHook, waitFor } from '@testing-library/react'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import { usePreviewDocument } from '@/hooks/usePreviewDocument'
import type { DocMeta } from '@/types'
import { FileDisplayType } from '@shared/utils/fileType'

describe('usePreviewDocument', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('notifies path change when doc updates', async () => {
    const onDocPathChange = vi.fn()
    const { result } = renderHook(() => usePreviewDocument({ onDocPathChange }))
    const doc: DocMeta = { path: 'docs/demo.mdx', content: '# Title' }

    await act(async () => {
      result.current.onDocChange(doc)
    })

    expect(onDocPathChange).toHaveBeenCalledWith('docs/demo.mdx')
    await waitFor(() => {
      expect(result.current.content).toBe('# Title')
    })
  })

  it('setDoc can skip notifying path changes', async () => {
    const onDocPathChange = vi.fn()
    const { result } = renderHook(() => usePreviewDocument({ onDocPathChange }))
    const doc: DocMeta = { path: 'docs/demo.mdx', content: '# Title' }

    await act(async () => {
      result.current.setDoc(doc, { notifyPath: false })
    })

    expect(onDocPathChange).not.toHaveBeenCalled()
  })

  it('returns content for image docs', async () => {
    const { result } = renderHook(() => usePreviewDocument())
    const doc: DocMeta = {
      path: 'assets/demo.png',
      content: 'local-file://vault-id/vaultRoot/assets/demo.png',
      displayType: FileDisplayType.IMAGE
    }

    await act(async () => {
      result.current.onDocChange(doc)
    })

    await waitFor(() => {
      expect(result.current.content).toContain('local-file://')
    })
  })

  it('scrolls heading when onTocClick is triggered', () => {
    const { result } = renderHook(() => usePreviewDocument())
    const heading = document.createElement('h1')
    const scrollSpy = vi.fn()
    heading.scrollIntoView = scrollSpy
    const container = document.createElement('div')
    container.appendChild(heading)

    act(() => {
      result.current.previewRef.current = container
    })

    result.current.onTocClick(0)
    expect(scrollSpy).toHaveBeenCalled()
  })
})
