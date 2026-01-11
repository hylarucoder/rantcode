import { z } from 'zod'

import type { GeneralSettings } from '@shared/orpc/schemas'
import { generalSettingsSchema } from '@shared/orpc/schemas'

import { loggerService } from '../services/loggerService'
import { createJsonStore } from './jsonStore'

const log = loggerService.child('store')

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

export function writeGeneral(next: GeneralSettings): void {
  const oldVal = currentGeneral
  currentGeneral = next

  settingsStore.write({ general: next }).catch((err) => {
    log.error('write-settings-failed', { error: err })
  })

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

// 初始化时加载设置
settingsStore
  .read()
  .then((data) => {
    if (data.general) {
      currentGeneral = data.general
    }
  })
  .catch((err) => {
    log.warn('load-settings-at-startup-failed', { error: err })
  })
