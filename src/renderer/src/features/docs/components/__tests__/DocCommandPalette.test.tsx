import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import DocCommandPalette from '../DocCommandPalette'

/**
 * Mock the vault provider
 */
vi.mock('@/app/providers', () => ({
    useVault: () => ({ vaultId: 'test-vault-id' })
}))

/**
 * Mock the file system query hook
 */
const mockUseFsTreeQuery = vi.fn()
vi.mock('@/features/docs', () => ({
    useFsTreeQuery: () => mockUseFsTreeQuery(),
    fetchFile: vi.fn().mockResolvedValue({
        path: '/test/file.md',
        content: '# Test Content'
    })
}))

/**
 * Mock CommandDialog components to simplify testing
 */
vi.mock('@/components/ui/command', () => ({
    CommandDialog: ({ children, open }: { children: React.ReactNode; open: boolean }) =>
        open ? <div data-testid="command-dialog">{children}</div> : null,
    CommandEmpty: ({ children }: { children: React.ReactNode }) => (
        <div data-testid="command-empty">{children}</div>
    ),
    CommandGroup: ({ children, heading }: { children: React.ReactNode; heading: string }) => (
        <div data-testid="command-group" data-heading={heading}>
            {children}
        </div>
    ),
    CommandInput: ({ placeholder }: { placeholder: string }) => (
        <input data-testid="command-input" placeholder={placeholder} />
    ),
    CommandItem: ({
        children,
        onSelect
    }: {
        children: React.ReactNode
        onSelect: () => void
    }) => (
        <button data-testid="command-item" onClick={onSelect}>
            {children}
        </button>
    ),
    CommandList: ({ children }: { children: React.ReactNode }) => (
        <div data-testid="command-list">{children}</div>
    )
}))

describe('DocCommandPalette', () => {
    const mockOnDocChange = vi.fn()

    beforeEach(() => {
        vi.clearAllMocks()
        mockUseFsTreeQuery.mockReturnValue({
            data: null,
            isLoading: false
        })
    })

    afterEach(() => {
        vi.clearAllMocks()
    })

    describe('keyboard shortcut', () => {
        it('opens dialog on Cmd+K', async () => {
            render(<DocCommandPalette onDocChange={mockOnDocChange} />)

            // Dialog should be closed initially
            expect(screen.queryByTestId('command-dialog')).not.toBeInTheDocument()

            // Simulate Cmd+K
            fireEvent.keyDown(window, { key: 'k', metaKey: true })

            await waitFor(() => {
                expect(screen.getByTestId('command-dialog')).toBeInTheDocument()
            })
        })

        it('opens dialog on Ctrl+K', async () => {
            render(<DocCommandPalette onDocChange={mockOnDocChange} />)

            fireEvent.keyDown(window, { key: 'K', ctrlKey: true })

            await waitFor(() => {
                expect(screen.getByTestId('command-dialog')).toBeInTheDocument()
            })
        })

        it('toggles dialog on repeated Cmd+K', async () => {
            render(<DocCommandPalette onDocChange={mockOnDocChange} />)

            // Open
            fireEvent.keyDown(window, { key: 'k', metaKey: true })
            await waitFor(() => {
                expect(screen.getByTestId('command-dialog')).toBeInTheDocument()
            })

            // Close
            fireEvent.keyDown(window, { key: 'k', metaKey: true })
            await waitFor(() => {
                expect(screen.queryByTestId('command-dialog')).not.toBeInTheDocument()
            })
        })
    })

    describe('loading state', () => {
        it('shows loading indicator when fetching files', async () => {
            mockUseFsTreeQuery.mockReturnValue({
                data: null,
                isLoading: true
            })

            render(<DocCommandPalette onDocChange={mockOnDocChange} />)
            fireEvent.keyDown(window, { key: 'k', metaKey: true })

            await waitFor(() => {
                expect(screen.getByText('Loading...')).toBeInTheDocument()
            })
        })
    })

    describe('empty state', () => {
        it('shows empty message when no files available', async () => {
            mockUseFsTreeQuery.mockReturnValue({
                data: null,
                isLoading: false
            })

            render(<DocCommandPalette onDocChange={mockOnDocChange} />)
            fireEvent.keyDown(window, { key: 'k', metaKey: true })

            await waitFor(() => {
                expect(screen.getByTestId('command-empty')).toBeInTheDocument()
                expect(screen.getByText('没有可用的文档文件')).toBeInTheDocument()
            })
        })
    })

    describe('file listing', () => {
        it('displays files from vault tree', async () => {
            mockUseFsTreeQuery.mockReturnValue({
                data: {
                    name: 'root',
                    dir: true,
                    children: [
                        { name: 'README.md', path: 'README.md', dir: false },
                        {
                            name: 'docs', path: 'docs', dir: true, children: [
                                { name: 'guide.md', path: 'docs/guide.md', dir: false }
                            ]
                        }
                    ]
                },
                isLoading: false
            })

            render(<DocCommandPalette onDocChange={mockOnDocChange} />)
            fireEvent.keyDown(window, { key: 'k', metaKey: true })

            await waitFor(() => {
                expect(screen.getByTestId('command-group')).toBeInTheDocument()
                const items = screen.getAllByTestId('command-item')
                expect(items.length).toBe(2) // README.md and guide.md (flattened)
            })
        })

        it('flattens nested directories', async () => {
            mockUseFsTreeQuery.mockReturnValue({
                data: {
                    name: 'root',
                    dir: true,
                    children: [
                        {
                            name: 'level1',
                            dir: true,
                            children: [
                                {
                                    name: 'level2',
                                    dir: true,
                                    children: [{ name: 'deep.md', path: 'level1/level2/deep.md', dir: false }]
                                }
                            ]
                        }
                    ]
                },
                isLoading: false
            })

            render(<DocCommandPalette onDocChange={mockOnDocChange} />)
            fireEvent.keyDown(window, { key: 'k', metaKey: true })

            await waitFor(() => {
                const items = screen.getAllByTestId('command-item')
                expect(items.length).toBe(1)
                expect(screen.getByText('deep.md')).toBeInTheDocument()
            })
        })
    })

    describe('file selection', () => {
        it('calls onDocChange when file is selected', async () => {
            const { fetchFile } = await import('@/features/docs')

            mockUseFsTreeQuery.mockReturnValue({
                data: {
                    name: 'root',
                    dir: true,
                    children: [{ name: 'test.md', path: 'test.md', dir: false }]
                },
                isLoading: false
            })

            render(<DocCommandPalette onDocChange={mockOnDocChange} />)
            fireEvent.keyDown(window, { key: 'k', metaKey: true })

            await waitFor(() => {
                expect(screen.getByTestId('command-item')).toBeInTheDocument()
            })

            fireEvent.click(screen.getByTestId('command-item'))

            await waitFor(() => {
                expect(fetchFile).toHaveBeenCalled()
            })
        })
    })

    describe('cleanup', () => {
        it('removes keyboard listener on unmount', () => {
            const removeEventListenerSpy = vi.spyOn(window, 'removeEventListener')

            const { unmount } = render(<DocCommandPalette onDocChange={mockOnDocChange} />)
            unmount()

            expect(removeEventListenerSpy).toHaveBeenCalledWith('keydown', expect.any(Function))
            removeEventListenerSpy.mockRestore()
        })
    })
})
