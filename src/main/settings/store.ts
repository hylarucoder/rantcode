import { z } from 'zod'

import type { GeneralSettings } from '@shared/orpc/schemas'
import { generalSettingsSchema } from '@shared/orpc/schemas'

import { createJsonStore } from './jsonStore'

const defaults: GeneralSettings = {
  language: 'zh-CN',
  theme: 'dark',
  zoomFactor: 1,
  trayEnabled: false,
  autoLaunch: false,
  appearance: {
    transparent: false,
    vibrancy: false,
    hardwareAcceleration: true,
    waylandShortcutsPortal: true
  }
}

// 使用 createJsonStore 替代 electron-store
const settingsStore = createJsonStore<{ general: GeneralSettings }>('settings.json', {
  defaultValue: { general: defaults },
  schema: z.object({
    general: generalSettingsSchema
  })
})

// 简单的事件监听器，用于模拟 onDidChange
type ChangeCallback = (newVal: GeneralSettings, oldVal: GeneralSettings | undefined) => void
let currentGeneral: GeneralSettings = defaults
const changeListeners = new Set<ChangeCallback>()

export function readGeneral(): GeneralSettings {
  return currentGeneral
}

export async function writeGeneral(next: GeneralSettings): Promise<void> {
  const oldVal = currentGeneral
  currentGeneral = next

  await settingsStore.write({ general: next })

  // 通知监听器
  for (const cb of changeListeners) {
    cb(next, oldVal)
  }
}

export function onGeneralChange(
  cb: (newVal: GeneralSettings, oldVal: GeneralSettings | undefined) => void
): () => void {
  changeListeners.add(cb)
  // 立即调用一次，通知当前值
  cb(currentGeneral, undefined)

  return function unsubscribe(): void {
    changeListeners.delete(cb)
  }
}

/**
 * 初始化设置（必须在应用启动时调用）
 * 失败会抛出错误，调用方需处理
 */
export async function initSettings(): Promise<void> {
  const data = await settingsStore.read()
  if (data.general) {
    currentGeneral = data.general
  }
}
