import type { z } from 'zod'
import { generalSettingsSchema } from '../../shared/orpc/schemas'
import { createJsonStore } from './jsonStore'

export type GeneralSettings = z.infer<typeof generalSettingsSchema>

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
  schema: {
    general: generalSettingsSchema
  }
})

// 简单的事件监听器，用于模拟 onDidChange
type ChangeCallback = (newVal: GeneralSettings, oldVal: GeneralSettings | undefined) => void
let currentGeneral: GeneralSettings = defaults
const changeListeners = new Set<ChangeCallback>()

export function readGeneral(): GeneralSettings {
  return currentGeneral
}

export function writeGeneral(next: GeneralSettings): void {
  const oldVal = currentGeneral
  currentGeneral = next
  settingsStore.write({ general: next }).catch((err) => {
    console.error('Failed to write settings:', err)
  })
  // 通知监听器
  changeListeners.forEach((cb) => cb(next, oldVal))
}

export function onGeneralChange(
  cb: (newVal: GeneralSettings, oldVal: GeneralSettings | undefined) => void
): () => void {
  changeListeners.add(cb)
  // 立即调用一次，通知当前值
  cb(currentGeneral, undefined)
  return () => changeListeners.delete(cb)
}

// 初始化时加载设置
settingsStore
  .read()
  .then((data) => {
    if (data.general) {
      currentGeneral = data.general
    }
  })
  .catch((err) => {
    console.warn('Failed to load settings at startup:', err)
  })
