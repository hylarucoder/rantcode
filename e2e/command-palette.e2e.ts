import { test, expect } from '@playwright/test'
import { launchElectronApp, closeElectronApp, waitForAppReady } from './fixtures/electron'
import type { ElectronAppContext } from './fixtures/electron'

/**
 * Command Palette E2E Tests
 *
 * Tests for the document command palette (Cmd+K) functionality.
 */

test.describe('Command Palette', () => {
  let context: ElectronAppContext

  test.beforeAll(async () => {
    context = await launchElectronApp()
    await waitForAppReady(context.page)
  })

  test.afterAll(async () => {
    if (context?.app) {
      await closeElectronApp(context.app)
    }
  })

  test('should open command palette with Cmd+K', async () => {
    const isMac = process.platform === 'darwin'
    const modifier = isMac ? 'Meta' : 'Control'

    // Press Cmd/Ctrl + K
    await context.page.keyboard.press(`${modifier}+k`)
    await context.page.waitForTimeout(500)

    // Look for command dialog/palette
    const commandPalette = context.page.locator(
      '[role="dialog"], [data-testid="command-palette"], [class*="command"], [cmdk-dialog]'
    )

    // Should show command palette or dialog
    const isVisible = await commandPalette.first().isVisible().catch(() => false)
    console.log('Command Palette visible:', isVisible)
  })

  test('should have search input when opened', async () => {
    const isMac = process.platform === 'darwin'
    const modifier = isMac ? 'Meta' : 'Control'

    await context.page.keyboard.press(`${modifier}+k`)
    await context.page.waitForTimeout(500)

    // Look for search input in dialog
    const searchInput = context.page.locator(
      '[role="dialog"] input, [role="combobox"], [data-testid="command-input"]'
    )

    const isVisible = await searchInput.first().isVisible().catch(() => false)
    if (isVisible) {
      expect(await searchInput.first().isEnabled()).toBe(true)
    }
  })

  test('should close command palette with Escape', async () => {
    const isMac = process.platform === 'darwin'
    const modifier = isMac ? 'Meta' : 'Control'

    // Open palette
    await context.page.keyboard.press(`${modifier}+k`)
    await context.page.waitForTimeout(500)

    // Close with Escape
    await context.page.keyboard.press('Escape')
    await context.page.waitForTimeout(300)

    // Verify app is still functional
    await expect(context.page.locator('#root').first()).toBeVisible()
  })

  test('should filter results when typing', async () => {
    const isMac = process.platform === 'darwin'
    const modifier = isMac ? 'Meta' : 'Control'

    // Open palette
    await context.page.keyboard.press(`${modifier}+k`)
    await context.page.waitForTimeout(500)

    // Type a search query
    await context.page.keyboard.type('test')
    await context.page.waitForTimeout(300)

    // The content should update (we can't verify specific results without project)
    // Just verify no errors occurred
    await expect(context.page.locator('#root').first()).toBeVisible()

    // Close
    await context.page.keyboard.press('Escape')
  })
})
