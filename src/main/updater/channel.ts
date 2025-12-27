import { app } from 'electron'

export type UpdateChannel = 'stable' | 'nightly'

/**
 * 检测当前应用的更新渠道
 * 通过 productName 判断是 stable 还是 nightly 版本
 */
export function detectChannel(): UpdateChannel {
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
    repo: 'rantnote',
    // nightly 使用 prerelease，stable 使用 release
    releaseType: channel === 'nightly' ? ('prerelease' as const) : ('release' as const)
  }
}

