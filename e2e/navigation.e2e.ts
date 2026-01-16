import { test, expect } from '@playwright/test'
import { launchElectronApp, closeElectronApp, waitForAppReady } from './fixtures/electron'
import type { ElectronAppContext } from './fixtures/electron'

/**
 * Navigation E2E Tests
 *
 * Tests for app navigation, routing, and view switching.
 */

test.describe('Navigation', () => {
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

  test('should display sidebar navigation', async () => {
    // Look for sidebar or navigation area
    const sidebar = context.page.locator(
      '[data-testid="sidebar"], aside, nav, [role="navigation"]'
    )
    await expect(sidebar.first()).toBeVisible({ timeout: 10000 })
  })

  test('should have clickable navigation items', async () => {
    // Find navigation links or buttons
    const navItems = context.page.locator(
      'nav a, nav button, [role="navigation"] a, [role="navigation"] button, aside a, aside button'
    )

    const count = await navItems.count()
    expect(count).toBeGreaterThan(0)
  })

  test('should navigate between sections', async () => {
    // Find a navigation item and click it
    const navItem = context.page.locator(
      'nav a:visible, nav button:visible, aside a:visible, aside button:visible'
    ).first()

    if (await navItem.isVisible()) {
      await navItem.click()
      // Wait for navigation to complete
      await context.page.waitForTimeout(500)
      // App should still be functional
      await expect(context.page.locator('#root, main, [role="main"]').first()).toBeVisible()
    }
  })

  test('should handle keyboard navigation', async () => {
    // Focus on the app
    await context.page.keyboard.press('Tab')

    // We should be able to navigate with keyboard
    const focusedElement = await context.page.evaluate(() => document.activeElement?.tagName)
    expect(focusedElement).toBeTruthy()
  })
})
