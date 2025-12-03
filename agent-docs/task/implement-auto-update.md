---
title: 实现自动更新功能
status: done
priority: P1
owner: ''
---

# 实现自动更新功能

> 本文档记录 RantCode 应用的自动更新功能实现计划，支持从 GitHub Releases 自动检测并下载更新。

## 概览

| 功能模块 | 状态 | 说明 |
|----------|------|------|
| 更新服务实现 | 🔴 待开始 | 主进程 autoUpdater 集成 |
| 多渠道支持 | 🔴 待开始 | Nightly/Stable 独立更新渠道 |
| 更新 UI | 🔴 待开始 | 渲染进程更新提示界面 |
| 用户设置 | 🔴 待开始 | 自动检查更新等配置项 |

---

## 1. 背景分析

### 1.1 当前状态

- 已安装 `electron-updater` 依赖
- 两个独立的构建配置（nightly/stable）
- 发布到同一个 GitHub repo，但使用不同的 release 类型
- **尚未实现任何自动更新代码**

### 1.2 构建配置差异

| 配置项 | Stable | Nightly |
|--------|--------|---------|
| appId | `io.hylarucoder.rantcode` | `io.hylarucoder.rantcode.nightly` |
| productName | RantCode | RantCode Nightly |
| releaseType | `release` | `prerelease` |
| 更新缓存目录 | `rantcode-updater` | `rantcode-nightly-updater` |

### 1.3 GitHub Release 结构

```
GitHub Releases
├── v0.1.0 (release)           # Stable 版本
│   ├── rantcode-0.1.0-arm64.dmg
│   ├── rantcode-0.1.0-x64.dmg
│   └── latest-mac.yml
├── v0.1.1-nightly.20251203 (prerelease)  # Nightly 版本
│   ├── rantcode-0.1.1-nightly.xxx-arm64.dmg
│   └── latest-mac.yml
└── ...
```

---

## 2. 架构设计

### 2.1 更新渠道策略

```
┌─────────────────────────────────────────────────────────────┐
│                    GitHub Releases                          │
├─────────────────────────────┬───────────────────────────────┤
│     Stable Channel          │      Nightly Channel          │
│   (releaseType: release)    │  (releaseType: prerelease)    │
├─────────────────────────────┼───────────────────────────────┤
│  RantCode (Stable)          │  RantCode Nightly             │
│  io.hylarucoder.rantcode    │  io.hylarucoder.rantcode.nightly
└─────────────────────────────┴───────────────────────────────┘
```

**关键点**：
- Stable 版本只检查 `release` 类型的发布
- Nightly 版本只检查 `prerelease` 类型的发布
- 两者通过 `electron-builder` 的 `publish.releaseType` 配置自动区分

### 2.2 模块划分

```
src/main/
├── updater/
│   ├── index.ts           # 导出更新服务
│   ├── autoUpdater.ts     # autoUpdater 封装
│   └── channel.ts         # 渠道检测工具
├── services/
│   └── ...
└── index.ts               # 集成更新服务
```

---

## 3. 实现详情

### 3.1 渠道检测 (`src/main/updater/channel.ts`)

```typescript
import { app } from 'electron'

export type UpdateChannel = 'stable' | 'nightly'

/**
 * 检测当前应用的更新渠道
 * 通过 appId 判断是 stable 还是 nightly 版本
 */
export function detectChannel(): UpdateChannel {
  // electron-builder 会在打包时将 appId 写入 app.name
  // nightly 版本的 productName 包含 "Nightly"
  const appName = app.getName()
  if (appName.toLowerCase().includes('nightly')) {
    return 'nightly'
  }
  return 'stable'
}

/**
 * 获取更新配置
 */
export function getUpdateConfig(channel: UpdateChannel) {
  return {
    provider: 'github' as const,
    owner: 'hylarucoder',
    repo: 'rantcode',
    releaseType: channel === 'nightly' ? 'prerelease' : 'release',
  }
}
```

### 3.2 更新服务 (`src/main/updater/autoUpdater.ts`)

```typescript
import { autoUpdater, UpdateInfo, ProgressInfo } from 'electron-updater'
import { app, BrowserWindow } from 'electron'
import { loggerService } from '../services/loggerService'
import { detectChannel, getUpdateConfig } from './channel'

const log = loggerService.child('updater')

export interface UpdateState {
  status: 'idle' | 'checking' | 'available' | 'downloading' | 'downloaded' | 'error'
  progress?: number
  info?: UpdateInfo
  error?: string
}

type UpdateListener = (state: UpdateState) => void

class UpdateService {
  private listeners: Set<UpdateListener> = new Set()
  private state: UpdateState = { status: 'idle' }
  private initialized = false

  init() {
    if (this.initialized) return
    this.initialized = true

    const channel = detectChannel()
    const config = getUpdateConfig(channel)

    log.info('Initializing updater', { channel, config })

    // 配置 autoUpdater
    autoUpdater.setFeedURL(config)
    autoUpdater.autoDownload = false // 用户确认后再下载
    autoUpdater.autoInstallOnAppQuit = true
    autoUpdater.allowPrerelease = channel === 'nightly'

    // 事件监听
    autoUpdater.on('checking-for-update', () => {
      log.info('Checking for update...')
      this.setState({ status: 'checking' })
    })

    autoUpdater.on('update-available', (info: UpdateInfo) => {
      log.info('Update available', { version: info.version })
      this.setState({ status: 'available', info })
    })

    autoUpdater.on('update-not-available', (info: UpdateInfo) => {
      log.info('Update not available', { version: info.version })
      this.setState({ status: 'idle', info })
    })

    autoUpdater.on('download-progress', (progress: ProgressInfo) => {
      this.setState({
        status: 'downloading',
        progress: progress.percent,
      })
    })

    autoUpdater.on('update-downloaded', (info: UpdateInfo) => {
      log.info('Update downloaded', { version: info.version })
      this.setState({ status: 'downloaded', info })
    })

    autoUpdater.on('error', (err: Error) => {
      log.error('Update error', { error: err.message })
      this.setState({ status: 'error', error: err.message })
    })
  }

  private setState(state: UpdateState) {
    this.state = state
    this.listeners.forEach(listener => listener(state))
    // 同步到所有渲染进程
    BrowserWindow.getAllWindows().forEach(win => {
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
    } catch (err) {
      const error = err instanceof Error ? err.message : 'Unknown error'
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

  getChannel(): string {
    return detectChannel()
  }

  getVersion(): string {
    return app.getVersion()
  }
}

export const updateService = new UpdateService()
```

### 3.3 oRPC 集成

在 `src/shared/orpc/contract.ts` 添加更新相关接口：

```typescript
// 更新相关 schemas
export const updateStateSchema = z.object({
  status: z.enum(['idle', 'checking', 'available', 'downloading', 'downloaded', 'error']),
  progress: z.number().optional(),
  info: z.object({
    version: z.string(),
    releaseDate: z.string().optional(),
    releaseNotes: z.string().optional(),
  }).optional(),
  error: z.string().optional(),
})

export const updateInfoSchema = z.object({
  channel: z.enum(['stable', 'nightly']),
  currentVersion: z.string(),
  state: updateStateSchema,
})

// 添加到 contract
export const contract = oc.router({
  // ... 现有路由
  updater: oc.router({
    getInfo: oc.route({
      method: 'GET',
      path: '/updater/info',
      outputSchema: updateInfoSchema,
    }),
    checkForUpdates: oc.route({
      method: 'POST',
      path: '/updater/check',
      outputSchema: updateStateSchema,
    }),
    downloadUpdate: oc.route({
      method: 'POST',
      path: '/updater/download',
      outputSchema: z.object({ success: z.boolean() }),
    }),
    quitAndInstall: oc.route({
      method: 'POST',
      path: '/updater/install',
      outputSchema: z.object({ success: z.boolean() }),
    }),
  }),
})
```

### 3.4 主进程 RPC 实现

在 `src/main/rpc.ts` 添加：

```typescript
import { updateService } from './updater'

// 在 router 中添加
updater: {
  getInfo: async () => ({
    channel: updateService.getChannel(),
    currentVersion: updateService.getVersion(),
    state: updateService.getState(),
  }),
  checkForUpdates: async () => {
    return updateService.checkForUpdates()
  },
  downloadUpdate: async () => {
    await updateService.downloadUpdate()
    return { success: true }
  },
  quitAndInstall: async () => {
    updateService.quitAndInstall()
    return { success: true }
  },
},
```

### 3.5 Preload 事件桥接

在 `src/preload/bridges/` 添加更新事件桥接：

```typescript
// src/preload/bridges/updater.ts
import { ipcRenderer } from 'electron'

export function setupUpdaterBridge() {
  return {
    onStateChanged: (callback: (state: unknown) => void) => {
      const handler = (_event: unknown, state: unknown) => callback(state)
      ipcRenderer.on('updater:state-changed', handler)
      return () => ipcRenderer.removeListener('updater:state-changed', handler)
    },
  }
}
```

---

## 4. 渲染层 UI

### 4.1 更新状态 Store

```typescript
// src/renderer/src/features/settings/state/updateStore.ts
import { create } from 'zustand'

interface UpdateState {
  status: 'idle' | 'checking' | 'available' | 'downloading' | 'downloaded' | 'error'
  progress?: number
  info?: {
    version: string
    releaseDate?: string
    releaseNotes?: string
  }
  error?: string
  channel: 'stable' | 'nightly'
  currentVersion: string
}

interface UpdateStore {
  state: UpdateState
  setState: (state: Partial<UpdateState>) => void
  checkForUpdates: () => Promise<void>
  downloadUpdate: () => Promise<void>
  installUpdate: () => void
}

export const useUpdateStore = create<UpdateStore>((set, get) => ({
  state: {
    status: 'idle',
    channel: 'stable',
    currentVersion: '0.0.0',
  },
  setState: (newState) => set((s) => ({ state: { ...s.state, ...newState } })),
  checkForUpdates: async () => {
    // 调用 oRPC
  },
  downloadUpdate: async () => {
    // 调用 oRPC
  },
  installUpdate: () => {
    // 调用 oRPC
  },
}))
```

### 4.2 更新组件

```tsx
// src/renderer/src/features/settings/components/UpdateSection.tsx
export function UpdateSection() {
  const { state, checkForUpdates, downloadUpdate, installUpdate } = useUpdateStore()

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3>版本更新</h3>
          <p className="text-sm text-muted-foreground">
            当前版本：{state.currentVersion}
            <span className="ml-2 text-xs">({state.channel})</span>
          </p>
        </div>
        {state.status === 'idle' && (
          <Button onClick={checkForUpdates}>检查更新</Button>
        )}
        {state.status === 'checking' && (
          <Button disabled>检查中...</Button>
        )}
        {state.status === 'available' && (
          <Button onClick={downloadUpdate}>
            下载 v{state.info?.version}
          </Button>
        )}
        {state.status === 'downloading' && (
          <div className="flex items-center gap-2">
            <Progress value={state.progress} />
            <span>{state.progress?.toFixed(0)}%</span>
          </div>
        )}
        {state.status === 'downloaded' && (
          <Button onClick={installUpdate}>重启并安装</Button>
        )}
        {state.status === 'error' && (
          <div className="text-destructive text-sm">{state.error}</div>
        )}
      </div>
    </div>
  )
}
```

### 4.3 更新提示弹窗

当检测到新版本时，显示非模态通知：

```tsx
// src/renderer/src/features/settings/components/UpdateNotification.tsx
export function UpdateNotification() {
  const { state, downloadUpdate } = useUpdateStore()

  if (state.status !== 'available') return null

  return (
    <div className="fixed bottom-4 right-4 bg-card border rounded-lg p-4 shadow-lg">
      <h4>发现新版本 v{state.info?.version}</h4>
      <p className="text-sm text-muted-foreground">
        {state.channel === 'nightly' ? 'Nightly 预览版' : '稳定版'}
      </p>
      <div className="mt-2 flex gap-2">
        <Button size="sm" onClick={downloadUpdate}>下载更新</Button>
        <Button size="sm" variant="ghost">稍后提醒</Button>
      </div>
    </div>
  )
}
```

---

## 5. 用户设置集成

### 5.1 添加设置项

在 `generalSettingsSchema` 中添加：

```typescript
export const generalSettingsSchema = z.object({
  // ... 现有字段
  updates: z.object({
    autoCheck: z.boolean().default(true),        // 启动时自动检查
    autoDownload: z.boolean().default(false),    // 自动下载（仅显示安装按钮）
    checkInterval: z.number().default(24),       // 检查间隔（小时）
  }).default({}),
})
```

### 5.2 定时检查

在主进程中添加定时检查逻辑：

```typescript
// 在 app.whenReady() 中
const settings = await readGeneralSettings()
if (settings.updates.autoCheck) {
  // 启动后延迟检查，避免影响启动速度
  setTimeout(() => {
    updateService.checkForUpdates()
  }, 10000) // 10 秒后检查

  // 定时检查
  setInterval(() => {
    updateService.checkForUpdates()
  }, settings.updates.checkInterval * 60 * 60 * 1000)
}
```

---

## 6. 开发与测试

### 6.1 开发环境配置

`dev-app-update.yml` 用于开发环境测试：

```yaml
provider: github
owner: hylarucoder
repo: rantcode
updaterCacheDirName: rantcode-updater
```

### 6.2 测试步骤

1. **本地测试**：
   ```bash
   # 构建一个旧版本
   pnpm build:nightly
   # 手动创建一个更高版本的 GitHub Release
   # 运行应用，触发检查更新
   ```

2. **模拟更新流程**：
   - 检查更新 → 显示新版本信息
   - 下载更新 → 显示进度条
   - 安装更新 → 重启应用

### 6.3 注意事项

- 开发环境下 `autoUpdater` 默认不工作，需要打包后测试
- macOS 需要代码签名才能使用自动更新
- 测试时可临时禁用签名要求

---

## 7. 实施计划

### Phase 1：核心功能（1 天）

- [ ] 创建 `src/main/updater/` 目录结构
- [ ] 实现渠道检测 (`channel.ts`)
- [ ] 实现更新服务 (`autoUpdater.ts`)
- [ ] 集成到主进程入口

### Phase 2：oRPC 集成（0.5 天）

- [ ] 添加 contract schemas
- [ ] 实现 RPC handlers
- [ ] 添加 preload 事件桥接

### Phase 3：UI 实现（1 天）

- [ ] 创建 updateStore
- [ ] 实现 UpdateSection 组件
- [ ] 实现 UpdateNotification 弹窗
- [ ] 集成到设置页面

### Phase 4：测试与完善（0.5 天）

- [ ] 本地打包测试
- [ ] 测试 nightly/stable 独立更新
- [ ] 添加用户设置项
- [ ] 文档更新

---

## 8. 验收标准

- [ ] Stable 版本只接收 release 类型更新
- [ ] Nightly 版本只接收 prerelease 类型更新
- [ ] 更新检查、下载、安装流程完整
- [ ] UI 正确显示更新状态和进度
- [ ] 用户可以配置自动检查更新
- [ ] 错误情况有友好提示

---

## 附录：相关文件

| 文件 | 说明 |
|------|------|
| `electron-builder.stable.yml` | Stable 构建配置 |
| `electron-builder.nightly.yml` | Nightly 构建配置 |
| `dev-app-update.yml` | 开发环境更新配置 |
| `scripts/build-channel.ts` | 构建脚本 |

## 参考资料

- [electron-updater 文档](https://www.electron.build/auto-update)
- [GitHub Releases 作为更新源](https://www.electron.build/configuration/publish#githuboptions)

