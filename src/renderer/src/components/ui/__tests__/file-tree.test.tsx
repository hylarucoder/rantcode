import { describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Tree, Folder, File, type TreeViewElement } from '../file-tree'

/**
 * File Tree Component Tests
 *
 * Tests for the File Tree UI component covering:
 * - Basic rendering (Tree, Folder, File)
 * - Keyboard navigation (↑↓←→, Enter, Space)
 * - Selection and focus state
 * - Expand/collapse behavior
 * - Drag and drop
 * - Dirty indicator
 */

// ============================================================================
// Test Utilities
// ============================================================================

/** Standard test tree structure */
const createTestElements = (): TreeViewElement[] => [
  {
    id: 'root',
    name: 'root',
    children: [
      {
        id: 'folder1',
        name: 'folder1',
        children: [
          { id: 'file1.md', name: 'file1.md', isSelectable: true },
          { id: 'file2.md', name: 'file2.md', isSelectable: true }
        ]
      },
      {
        id: 'folder2',
        name: 'folder2',
        children: [{ id: 'file3.md', name: 'file3.md', isSelectable: true }]
      },
      { id: 'root-file.md', name: 'root-file.md', isSelectable: true }
    ]
  }
]

/** Render tree with recursive folder/file structure */
const renderTree = (
  elements: TreeViewElement[],
  props?: Partial<React.ComponentProps<typeof Tree>>
) => {
  const renderNode = (node: TreeViewElement): React.ReactNode => {
    if (node.children?.length) {
      return (
        <Folder key={node.id} value={node.id} element={node.name}>
          {node.children.map(renderNode)}
        </Folder>
      )
    }
    return (
      <File key={node.id} value={node.id}>
        {node.name}
      </File>
    )
  }

  return render(
    <Tree elements={elements} {...props}>
      {elements.map(renderNode)}
    </Tree>
  )
}

/** Setup tree and return user + container for keyboard testing */
const setupKeyboardTest = async (expandedItems: string[] = ['root']) => {
  const user = userEvent.setup()
  const elements = createTestElements()
  const { container } = renderTree(elements, { initialExpandedItems: expandedItems })
  const treeContainer = container.firstChild as HTMLElement

  // Focus the tree container
  await user.click(treeContainer)

  return { user, treeContainer, elements }
}

/** Get button element for a tree node by text */
const getNodeButton = (text: string) => screen.getByText(text).closest('button')

/** Assert focus ring is on a specific node */
const expectFocusOn = (text: string) => {
  expect(getNodeButton(text)).toHaveClass('ring-1', 'ring-primary/50')
}

// ============================================================================
// Tests
// ============================================================================

describe('File Tree', () => {
  describe('Basic Rendering', () => {
    it('renders tree container', () => {
      const { container } = renderTree(createTestElements())
      expect(container.firstChild).toBeInTheDocument()
    })

    it('renders folders when expanded', () => {
      renderTree(createTestElements(), { initialExpandedItems: ['root'] })
      expect(screen.getByText('folder1')).toBeInTheDocument()
      expect(screen.getByText('folder2')).toBeInTheDocument()
    })

    it('renders files when parent folder expanded', () => {
      renderTree(createTestElements(), { initialExpandedItems: ['root', 'folder1'] })
      expect(screen.getByText('file1.md')).toBeInTheDocument()
      expect(screen.getByText('file2.md')).toBeInTheDocument()
    })

    it('hides nested content when folder collapsed', () => {
      renderTree(createTestElements(), { initialExpandedItems: ['root'] })
      expect(screen.queryByText('file1.md')).not.toBeInTheDocument()
    })

    it('expands all specified folders', () => {
      renderTree(createTestElements(), {
        initialExpandedItems: ['root', 'folder1', 'folder2']
      })
      expect(screen.getByText('file1.md')).toBeInTheDocument()
      expect(screen.getByText('file3.md')).toBeInTheDocument()
    })
  })

  describe('Keyboard Navigation', () => {
    it('focuses first item on container focus', async () => {
      await setupKeyboardTest()
      expectFocusOn('root')
    })

    it('ArrowDown moves focus to next item', async () => {
      const { user } = await setupKeyboardTest(['root', 'folder1'])

      await user.keyboard('{ArrowDown}')
      expectFocusOn('folder1')
    })

    it('ArrowUp moves focus to previous item', async () => {
      const { user } = await setupKeyboardTest(['root', 'folder1'])

      // Navigate: root -> folder1 -> file1 -> folder1
      await user.keyboard('{ArrowDown}{ArrowDown}{ArrowUp}')
      expectFocusOn('folder1')
    })

    it('ArrowLeft collapses expanded folder', async () => {
      const { user } = await setupKeyboardTest(['root', 'folder1'])

      await user.keyboard('{ArrowDown}') // focus folder1
      await user.keyboard('{ArrowLeft}') // collapse folder1

      expect(screen.queryByText('file1.md')).not.toBeInTheDocument()
    })

    it('ArrowLeft on collapsed folder moves to parent', async () => {
      const { user } = await setupKeyboardTest(['root'])

      await user.keyboard('{ArrowDown}') // focus folder1 (collapsed)
      await user.keyboard('{ArrowLeft}') // move to parent

      expectFocusOn('root')
    })

    it('ArrowRight expands collapsed folder', async () => {
      const { user } = await setupKeyboardTest(['root'])

      await user.keyboard('{ArrowDown}') // focus folder1
      await user.keyboard('{ArrowRight}') // expand folder1

      expect(screen.getByText('file1.md')).toBeInTheDocument()
    })

    it('ArrowRight on expanded folder moves to first child', async () => {
      const { user } = await setupKeyboardTest(['root', 'folder1'])

      await user.keyboard('{ArrowDown}') // focus folder1
      await user.keyboard('{ArrowRight}') // move to first child

      expectFocusOn('file1.md')
    })

    it('Enter toggles folder expand state', async () => {
      const { user } = await setupKeyboardTest(['root'])

      await user.keyboard('{ArrowDown}') // focus folder1
      await user.keyboard('{Enter}') // expand

      expect(screen.getByText('file1.md')).toBeInTheDocument()

      await user.keyboard('{Enter}') // collapse
      expect(screen.queryByText('file1.md')).not.toBeInTheDocument()
    })

    it('Enter on file triggers onFileOpen', async () => {
      const onFileOpen = vi.fn()
      const user = userEvent.setup()
      const elements = createTestElements()
      const { container } = renderTree(elements, {
        initialExpandedItems: ['root', 'folder1'],
        onFileOpen
      })

      await user.click(container.firstChild as HTMLElement)
      await user.keyboard('{ArrowDown}{ArrowDown}') // root -> folder1 -> file1
      await user.keyboard('{Enter}')

      expect(onFileOpen).toHaveBeenCalledWith('file1.md')
    })

    it('Space toggles folder expand state', async () => {
      const { user } = await setupKeyboardTest(['root'])

      await user.keyboard('{ArrowDown}') // focus folder1
      await user.keyboard(' ') // expand

      expect(screen.getByText('file1.md')).toBeInTheDocument()
    })
  })

  describe('Dirty Indicator', () => {
    it('shows indicator when isDirty=true', () => {
      render(
        <Tree elements={[{ id: 'file1', name: 'file1', isSelectable: true }]}>
          <File value="file1" isDirty>
            file1.md
          </File>
        </Tree>
      )

      expect(screen.getByTitle('未保存')).toBeInTheDocument()
      expect(screen.getByText('●')).toBeInTheDocument()
    })

    it('hides indicator when isDirty=false', () => {
      render(
        <Tree elements={[{ id: 'file1', name: 'file1', isSelectable: true }]}>
          <File value="file1" isDirty={false}>
            file1.md
          </File>
        </Tree>
      )

      expect(screen.queryByTitle('未保存')).not.toBeInTheDocument()
    })

    it('hides indicator by default', () => {
      render(
        <Tree elements={[{ id: 'file1', name: 'file1', isSelectable: true }]}>
          <File value="file1">file1.md</File>
        </Tree>
      )

      expect(screen.queryByTitle('未保存')).not.toBeInTheDocument()
    })
  })

  describe('Drag and Drop', () => {
    it('files are draggable', () => {
      render(
        <Tree elements={[{ id: 'file1', name: 'file1', isSelectable: true }]}>
          <File value="file1">file1.md</File>
        </Tree>
      )

      expect(screen.getByRole('button', { name: /file1\.md/ })).toHaveAttribute('draggable', 'true')
    })

    it('folders are draggable', () => {
      render(
        <Tree elements={[{ id: 'folder1', name: 'folder1', children: [] }]}>
          <Folder value="folder1" element="folder1" />
        </Tree>
      )

      expect(getNodeButton('folder1')).toHaveAttribute('draggable', 'true')
    })

    it('dragStart sets correct data', () => {
      render(
        <Tree elements={[{ id: 'test-file', name: 'test-file', isSelectable: true }]}>
          <File value="test-file">test-file.md</File>
        </Tree>
      )

      const mockDataTransfer = { setData: vi.fn(), effectAllowed: '' }
      fireEvent.dragStart(screen.getByRole('button', { name: /test-file\.md/ }), {
        dataTransfer: mockDataTransfer
      })

      expect(mockDataTransfer.setData).toHaveBeenCalledWith('text/plain', 'test-file')
      expect(mockDataTransfer.effectAllowed).toBe('move')
    })

    it('drop on folder triggers onFileDrop', () => {
      const onFileDrop = vi.fn()
      render(
        <Tree elements={[{ id: 'folder1', name: 'folder1', children: [] }]} onFileDrop={onFileDrop}>
          <Folder value="folder1" element="folder1" />
        </Tree>
      )

      fireEvent.drop(getNodeButton('folder1')!, {
        dataTransfer: { getData: () => 'dragged-file', dropEffect: '' }
      })

      expect(onFileDrop).toHaveBeenCalledWith('dragged-file', 'folder1')
    })

    it('drop on self is ignored', () => {
      const onFileDrop = vi.fn()
      render(
        <Tree elements={[{ id: 'folder1', name: 'folder1', children: [] }]} onFileDrop={onFileDrop}>
          <Folder value="folder1" element="folder1" />
        </Tree>
      )

      fireEvent.drop(getNodeButton('folder1')!, {
        dataTransfer: { getData: () => 'folder1', dropEffect: '' }
      })

      expect(onFileDrop).not.toHaveBeenCalled()
    })

    it('dragOver shows visual feedback', () => {
      render(
        <Tree elements={[{ id: 'folder1', name: 'folder1', children: [] }]}>
          <Folder value="folder1" element="folder1" />
        </Tree>
      )

      const folder = getNodeButton('folder1')!
      fireEvent.dragOver(folder, { dataTransfer: { dropEffect: '' }, preventDefault: vi.fn() })

      expect(folder).toHaveClass('bg-primary/20')
    })

    it('dragLeave removes visual feedback', () => {
      render(
        <Tree elements={[{ id: 'folder1', name: 'folder1', children: [] }]}>
          <Folder value="folder1" element="folder1" />
        </Tree>
      )

      const folder = getNodeButton('folder1')!
      fireEvent.dragOver(folder, { dataTransfer: { dropEffect: '' }, preventDefault: vi.fn() })
      fireEvent.dragLeave(folder)

      expect(folder).not.toHaveClass('bg-primary/20')
    })
  })

  describe('Selection & Focus', () => {
    it('click updates focus ring', async () => {
      const user = userEvent.setup()
      renderTree(createTestElements(), { initialExpandedItems: ['root', 'folder1'] })

      const file1Button = screen.getByRole('button', { name: /file1\.md/ })
      await user.click(file1Button)

      expect(file1Button).toHaveClass('ring-1')
    })

    it('click on file triggers onFileOpen', async () => {
      const onFileOpen = vi.fn()
      const user = userEvent.setup()
      renderTree(createTestElements(), {
        initialExpandedItems: ['root', 'folder1'],
        onFileOpen
      })

      await user.click(screen.getByRole('button', { name: /file1\.md/ }))

      expect(onFileOpen).toHaveBeenCalledWith('file1.md')
    })
  })

  describe('Disabled State', () => {
    it('disabled file cannot be clicked', () => {
      const onFileOpen = vi.fn()
      render(
        <Tree
          elements={[{ id: 'file1', name: 'file1', isSelectable: false }]}
          onFileOpen={onFileOpen}
        >
          <File value="file1" isSelectable={false}>
            file1.md
          </File>
        </Tree>
      )

      const btn = screen.getByRole('button', { name: /file1\.md/ })
      expect(btn).toBeDisabled()
      expect(btn).toHaveClass('cursor-not-allowed', 'opacity-50')

      fireEvent.click(btn)
      expect(onFileOpen).not.toHaveBeenCalled()
    })
  })

  describe('RTL Support', () => {
    it('applies rtl class when dir=rtl', () => {
      render(
        <Tree elements={[{ id: 'file1', name: 'file1', isSelectable: true }]} dir="rtl">
          <File value="file1">file1.md</File>
        </Tree>
      )

      expect(screen.getByRole('button', { name: /file1\.md/ })).toHaveClass('rtl')
    })
  })
})
