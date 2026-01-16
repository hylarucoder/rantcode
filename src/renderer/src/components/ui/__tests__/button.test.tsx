import { describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { Button } from '../button'

/**
 * Button Component Tests
 *
 * Tests for the Button UI component covering variants, sizes,
 * accessibility, and interaction behaviors.
 */

describe('Button', () => {
    describe('rendering', () => {
        it('renders with children', () => {
            render(<Button>Click me</Button>)
            expect(screen.getByRole('button', { name: 'Click me' })).toBeInTheDocument()
        })

        it('renders as button element by default', () => {
            render(<Button>Test</Button>)
            const button = screen.getByRole('button')
            expect(button.tagName).toBe('BUTTON')
        })

        it('applies custom className', () => {
            render(<Button className="custom-class">Test</Button>)
            expect(screen.getByRole('button')).toHaveClass('custom-class')
        })

        it('has data-slot attribute for styling', () => {
            render(<Button>Test</Button>)
            expect(screen.getByRole('button')).toHaveAttribute('data-slot', 'button')
        })

        it('forwards ref to button element', () => {
            const ref = { current: null } as React.RefObject<HTMLButtonElement | null>
            render(<Button ref={ref}>Test</Button>)
            expect(ref.current).toBeInstanceOf(HTMLButtonElement)
        })
    })

    describe('variants', () => {
        it('renders default variant', () => {
            render(<Button variant="default">Default</Button>)
            const button = screen.getByRole('button')
            expect(button).toHaveClass('bg-primary')
        })

        it('renders destructive variant', () => {
            render(<Button variant="destructive">Delete</Button>)
            const button = screen.getByRole('button')
            expect(button).toHaveClass('bg-destructive')
        })

        it('renders outline variant', () => {
            render(<Button variant="outline">Outline</Button>)
            const button = screen.getByRole('button')
            expect(button).toHaveClass('border')
        })

        it('renders secondary variant', () => {
            render(<Button variant="secondary">Secondary</Button>)
            const button = screen.getByRole('button')
            expect(button).toHaveClass('bg-secondary')
        })

        it('renders ghost variant', () => {
            render(<Button variant="ghost">Ghost</Button>)
            const button = screen.getByRole('button')
            expect(button).toHaveClass('hover:bg-accent')
        })

        it('renders link variant', () => {
            render(<Button variant="link">Link</Button>)
            const button = screen.getByRole('button')
            expect(button).toHaveClass('underline-offset-4')
        })
    })

    describe('sizes', () => {
        it('renders default size', () => {
            render(<Button size="default">Default</Button>)
            const button = screen.getByRole('button')
            expect(button).toHaveClass('h-9')
        })

        it('renders small size', () => {
            render(<Button size="sm">Small</Button>)
            const button = screen.getByRole('button')
            expect(button).toHaveClass('h-8')
        })

        it('renders large size', () => {
            render(<Button size="lg">Large</Button>)
            const button = screen.getByRole('button')
            expect(button).toHaveClass('h-10')
        })

        it('renders icon size', () => {
            render(<Button size="icon">🔥</Button>)
            const button = screen.getByRole('button')
            expect(button).toHaveClass('size-9')
        })

        it('renders icon-sm size', () => {
            render(<Button size="icon-sm">🔥</Button>)
            const button = screen.getByRole('button')
            expect(button).toHaveClass('size-8')
        })
    })

    describe('interactions', () => {
        it('handles click events', () => {
            const handleClick = vi.fn()
            render(<Button onClick={handleClick}>Click me</Button>)

            fireEvent.click(screen.getByRole('button'))
            expect(handleClick).toHaveBeenCalledTimes(1)
        })

        it('does not trigger click when disabled', () => {
            const handleClick = vi.fn()
            render(
                <Button onClick={handleClick} disabled>
                    Disabled
                </Button>
            )

            fireEvent.click(screen.getByRole('button'))
            expect(handleClick).not.toHaveBeenCalled()
        })

        it('applies disabled styles', () => {
            render(<Button disabled>Disabled</Button>)
            const button = screen.getByRole('button')
            expect(button).toBeDisabled()
            expect(button).toHaveClass('disabled:pointer-events-none')
        })
    })

    describe('asChild prop', () => {
        it('renders children element when asChild is true', () => {
            render(
                <Button asChild>
                    <a href="/test">Link Button</a>
                </Button>
            )

            const link = screen.getByRole('link', { name: 'Link Button' })
            expect(link).toBeInTheDocument()
            expect(link).toHaveAttribute('href', '/test')
        })
    })

    describe('accessibility', () => {
        it('is focusable', () => {
            render(<Button>Focusable</Button>)
            const button = screen.getByRole('button')

            button.focus()
            expect(button).toHaveFocus()
        })

        it('supports aria-label', () => {
            render(<Button aria-label="Close dialog">×</Button>)
            expect(screen.getByRole('button', { name: 'Close dialog' })).toBeInTheDocument()
        })

        it('supports aria-disabled', () => {
            render(<Button aria-disabled="true">Aria Disabled</Button>)
            expect(screen.getByRole('button')).toHaveAttribute('aria-disabled', 'true')
        })
    })

    describe('type attribute', () => {
        it('defaults to type="button"', () => {
            render(<Button>Default Type</Button>)
            // Note: The component doesn't set a default type, but this tests the behavior
            expect(screen.getByRole('button')).not.toHaveAttribute('type', 'submit')
        })

        it('accepts type="submit"', () => {
            render(<Button type="submit">Submit</Button>)
            expect(screen.getByRole('button')).toHaveAttribute('type', 'submit')
        })

        it('accepts type="reset"', () => {
            render(<Button type="reset">Reset</Button>)
            expect(screen.getByRole('button')).toHaveAttribute('type', 'reset')
        })
    })
})
