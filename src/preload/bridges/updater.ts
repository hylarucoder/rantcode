import { ipcRenderer } from 'electron'

import type { UpdateState } from '@shared/orpc/schemas/updater'

export type UpdateStateListener = (state: UpdateState) => void

export function createUpdaterBridge() {
  return {
    onStateChanged: function (callback: UpdateStateListener): () => void {
      function handler(_event: Electron.IpcRendererEvent, state: UpdateState): void {
        callback(state)
      }

      ipcRenderer.on('updater:state-changed', handler)

      return function (): void {
        ipcRenderer.removeListener('updater:state-changed', handler)
      }
    }
  }
}
