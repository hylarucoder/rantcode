import { app } from 'electron'
import type { UpdateChannel } from '@shared/types/update'

export type { UpdateChannel }
import { GITHUB_CONFIG } from '@shared/config/github'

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
    ...GITHUB_CONFIG,
    releaseType: channel === 'nightly' ? ('prerelease' as const) : ('release' as const)
  }
}
