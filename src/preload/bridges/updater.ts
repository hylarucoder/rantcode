import { ipcRenderer } from 'electron'
import type { UpdateState } from '../../shared/orpc/schemas/updater'

export type UpdateStateListener = (state: UpdateState) => void

/**
 * 创建更新事件桥接
 * 用于监听主进程的更新状态变化
 */
export function createUpdaterBridge() {
  return {
    /**
     * 监听更新状态变化
     * @returns 取消订阅函数
     */
    onStateChanged: (callback: UpdateStateListener): (() => void) => {
      const handler = (_event: Electron.IpcRendererEvent, state: UpdateState) => {
        callback(state)
      }
      ipcRenderer.on('updater:state-changed', handler)
      return () => {
        ipcRenderer.removeListener('updater:state-changed', handler)
      }
    }
  }
}

