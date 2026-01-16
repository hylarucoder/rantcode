import { _electron as electron, ElectronApplication, Page } from '@playwright/test'
import path from 'path'

/**
 * Electron Test Fixtures
 *
 * Shared utilities for launching and interacting with the Electron app in tests.
 */

export interface ElectronAppContext {
  app: ElectronApplication
  page: Page
}

/**
 * Launch the Electron application for testing
 */
export async function launchElectronApp(): Promise<ElectronAppContext> {
  // Build the app output path
  const mainPath = path.join(__dirname, '../../out/main/index.js')

  // Launch Electron
  const app = await electron.launch({
    args: [mainPath],
    env: {
      ...process.env,
      NODE_ENV: 'test',
      E2E_TEST: 'true'
    }
  })

  // Get the first window
  const page = await app.firstWindow()

  // Wait for app to be ready
  await page.waitForLoadState('domcontentloaded')

  return { app, page }
}

/**
 * Close the Electron application gracefully
 */
export async function closeElectronApp(app: ElectronApplication): Promise<void> {
  await app.close()
}

/**
 * Wait for the app to finish loading (after splash/initial load)
 */
export async function waitForAppReady(page: Page): Promise<void> {
  // Wait for the main content to be visible
  await page.waitForSelector('[data-testid="app-shell"], [data-testid="main-content"], main', {
    state: 'visible',
    timeout: 30000
  })
}

/**
 * Take a screenshot with a descriptive name
 */
export async function takeScreenshot(page: Page, name: string): Promise<void> {
  await page.screenshot({
    path: `e2e-results/screenshots/${name}.png`,
    fullPage: true
  })
}

/**
 * Get the app version from Electron
 */
export async function getAppVersion(app: ElectronApplication): Promise<string> {
  return await app.evaluate(async ({ app }) => app.getVersion())
}

/**
 * Check if the app is packaged
 */
export async function isAppPackaged(app: ElectronApplication): Promise<boolean> {
  return await app.evaluate(async ({ app }) => app.isPackaged)
}
