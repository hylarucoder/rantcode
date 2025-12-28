import { autoUpdater } from 'electron-updater'
import type { UpdateInfo, ProgressInfo } from 'electron-updater'
import { app, BrowserWindow } from 'electron'
import { loggerService } from '../services/loggerService'
import { detectChannel, getUpdateConfig, type UpdateChannel } from './channel'
import { getErrorMessage } from '../../../shared/utils/errorLike'

const log = loggerService.child('updater')

export interface UpdateState {
  status:
    | 'idle'
    | 'checking'
    | 'available'
    | 'not-available'
    | 'downloading'
    | 'downloaded'
    | 'error'
  progress?: number
  info?: {
    version: string
    releaseDate?: string
    releaseNotes?: string
  }
  error?: string
}

type UpdateListener = (state: UpdateState) => void

class UpdateService {
  private listeners: Set<UpdateListener> = new Set()
  private state: UpdateState = { status: 'idle' }
  private initialized = false
  private channel: UpdateChannel = 'stable'

  init(): void {
    if (this.initialized) return
    this.initialized = true

    this.channel = detectChannel()
    const config = getUpdateConfig(this.channel)

    log.info('Initializing updater', { channel: this.channel, config })

    // 配置 autoUpdater
    autoUpdater.setFeedURL({
      provider: config.provider,
      owner: config.owner,
      repo: config.repo
    })
    autoUpdater.autoDownload = false // 用户确认后再下载
    autoUpdater.autoInstallOnAppQuit = true
    autoUpdater.allowPrerelease = this.channel === 'nightly'

    // 事件监听
    autoUpdater.on('checking-for-update', () => {
      log.info('Checking for update...')
      this.setState({ status: 'checking' })
    })

    autoUpdater.on('update-available', (info: UpdateInfo) => {
      log.info('Update available', { version: info.version })
      this.setState({
        status: 'available',
        info: {
          version: info.version,
          releaseDate: info.releaseDate,
          releaseNotes: typeof info.releaseNotes === 'string' ? info.releaseNotes : undefined
        }
      })
    })

    autoUpdater.on('update-not-available', (info: UpdateInfo) => {
      log.info('Update not available', { version: info.version })
      this.setState({
        status: 'not-available',
        info: {
          version: info.version,
          releaseDate: info.releaseDate
        }
      })
    })

    autoUpdater.on('download-progress', (progress: ProgressInfo) => {
      this.setState({
        status: 'downloading',
        progress: progress.percent
      })
    })

    autoUpdater.on('update-downloaded', (info: UpdateInfo) => {
      log.info('Update downloaded', { version: info.version })
      this.setState({
        status: 'downloaded',
        info: {
          version: info.version,
          releaseDate: info.releaseDate,
          releaseNotes: typeof info.releaseNotes === 'string' ? info.releaseNotes : undefined
        }
      })
    })

    autoUpdater.on('error', (err: Error) => {
      log.error('Update error', { error: err.message })
      this.setState({ status: 'error', error: err.message })
    })
  }

  private setState(state: UpdateState): void {
    this.state = state
    this.listeners.forEach((listener) => listener(state))
    // 同步到所有渲染进程
    BrowserWindow.getAllWindows().forEach((win) => {
      win.webContents.send('updater:state-changed', state)
    })
  }

  getState(): UpdateState {
    return this.state
  }

  subscribe(listener: UpdateListener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  async checkForUpdates(): Promise<UpdateState> {
    this.init()
    try {
      await autoUpdater.checkForUpdates()
      return this.state
    } catch (err: unknown) {
      const error = getErrorMessage(err)
      this.setState({ status: 'error', error })
      return this.state
    }
  }

  async downloadUpdate(): Promise<void> {
    if (this.state.status !== 'available') {
      throw new Error('No update available to download')
    }
    await autoUpdater.downloadUpdate()
  }

  quitAndInstall(): void {
    if (this.state.status !== 'downloaded') {
      throw new Error('No update downloaded to install')
    }
    autoUpdater.quitAndInstall()
  }

  getChannel(): UpdateChannel {
    return this.channel
  }

  getVersion(): string {
    return app.getVersion()
  }
}

export const updateService = new UpdateService()
