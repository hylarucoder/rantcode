/**
 * Electron API Mocks
 *
 * 用于 main 层测试的 Electron API mock
 */

import { vi } from 'vitest'

export function createElectronAppMock() {
  return {
    getPath: vi.fn((name: string) => `/mock/path/${name}`),
    getName: vi.fn(() => 'rantnote'),
    getVersion: vi.fn(() => '0.0.1-test'),
    isPackaged: false,
    quit: vi.fn(),
    on: vi.fn(),
    once: vi.fn(),
    whenReady: vi.fn(() => Promise.resolve()),
    dock: {
      setIcon: vi.fn(),
      setBadge: vi.fn()
    }
  }
}

export function createBrowserWindowMock() {
  const webContents = {
    send: vi.fn(),
    on: vi.fn(),
    once: vi.fn(),
    openDevTools: vi.fn(),
    closeDevTools: vi.fn()
  }

  return vi.fn().mockImplementation(() => ({
    loadURL: vi.fn(() => Promise.resolve()),
    loadFile: vi.fn(() => Promise.resolve()),
    on: vi.fn(),
    once: vi.fn(),
    show: vi.fn(),
    hide: vi.fn(),
    close: vi.fn(),
    destroy: vi.fn(),
    isDestroyed: vi.fn(() => false),
    isVisible: vi.fn(() => true),
    focus: vi.fn(),
    blur: vi.fn(),
    webContents,
    getBounds: vi.fn(() => ({ x: 0, y: 0, width: 1200, height: 800 })),
    setBounds: vi.fn(),
    setTitle: vi.fn()
  }))
}

type IpcHandler = (event: unknown, ...args: unknown[]) => unknown

export function createIpcMainMock() {
  const handlers = new Map<string, IpcHandler>()

  return {
    handle: vi.fn((channel: string, handler: IpcHandler) => {
      handlers.set(channel, handler)
    }),
    on: vi.fn(),
    once: vi.fn(),
    removeHandler: vi.fn((channel: string) => {
      handlers.delete(channel)
    }),
    // Test helper: invoke a registered handler
    _invoke: async (channel: string, ...args: unknown[]) => {
      const handler = handlers.get(channel)
      if (handler) {
        return handler({}, ...args)
      }
      throw new Error(`No handler for channel: ${channel}`)
    }
  }
}

export function createShellMock() {
  return {
    openExternal: vi.fn(() => Promise.resolve()),
    openPath: vi.fn(() => Promise.resolve('')),
    showItemInFolder: vi.fn()
  }
}

export function createDialogMock() {
  return {
    showOpenDialog: vi.fn(() =>
      Promise.resolve({ canceled: false, filePaths: ['/mock/selected/path'] })
    ),
    showSaveDialog: vi.fn(() => Promise.resolve({ canceled: false, filePath: '/mock/save/path' })),
    showMessageBox: vi.fn(() => Promise.resolve({ response: 0 })),
    showErrorBox: vi.fn()
  }
}

export function createNativeThemeMock() {
  return {
    themeSource: 'system' as 'system' | 'light' | 'dark',
    shouldUseDarkColors: false,
    on: vi.fn(),
    off: vi.fn()
  }
}

/**
 * 创建完整的 Electron mock 对象
 */
export function createFullElectronMock() {
  return {
    app: createElectronAppMock(),
    BrowserWindow: createBrowserWindowMock(),
    ipcMain: createIpcMainMock(),
    shell: createShellMock(),
    dialog: createDialogMock(),
    nativeTheme: createNativeThemeMock()
  }
}
