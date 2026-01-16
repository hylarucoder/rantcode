import { test, expect } from '@playwright/test'
import { launchElectronApp, closeElectronApp, getAppVersion, isAppPackaged } from './fixtures/electron'
import type { ElectronAppContext } from './fixtures/electron'

/**
 * App Launch E2E Tests
 *
 * Tests for basic Electron app launch, window management,
 * and initial state verification.
 */

test.describe('App Launch', () => {
  let context: ElectronAppContext

  test.beforeAll(async () => {
    context = await launchElectronApp()
  })

  test.afterAll(async () => {
    if (context?.app) {
      await closeElectronApp(context.app)
    }
  })

  test('should launch the Electron app', async () => {
    expect(context.app).toBeTruthy()
    expect(context.page).toBeTruthy()
  })

  test('should have a window title', async () => {
    const title = await context.page.title()
    expect(title).toBeTruthy()
    // Title could be app name or document title
    expect(typeof title).toBe('string')
  })

  test('should have correct app version', async () => {
    const version = await getAppVersion(context.app)
    expect(version).toMatch(/^\d+\.\d+\.\d+/)
  })

  test('should not be packaged in development', async () => {
    const packaged = await isAppPackaged(context.app)
    expect(packaged).toBe(false)
  })

  test('should have visible main content', async () => {
    // Wait for main content area to be visible
    const mainContent = context.page.locator('main, [role="main"], #root')
    await expect(mainContent.first()).toBeVisible({ timeout: 10000 })
  })

  test('should not have JavaScript errors in console', async () => {
    const errors: string[] = []

    context.page.on('pageerror', (error) => {
      errors.push(error.message)
    })

    // Give some time for any errors to appear
    await context.page.waitForTimeout(2000)

    // Filter out known non-critical errors
    const criticalErrors = errors.filter(
      (e) => !e.includes('ResizeObserver') && !e.includes('AbortError')
    )

    expect(criticalErrors).toHaveLength(0)
  })
})
