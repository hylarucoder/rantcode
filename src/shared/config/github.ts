/**
 * GitHub 仓库配置
 * 单一真实来源：GitHub 仓库信息
 */

export const GITHUB_CONFIG = {
  provider: 'github' as const,
  owner: 'hylarucoder',
  repo: 'rantnote'
} as const

export type GithubConfig = typeof GITHUB_CONFIG

/** 获取 GitHub Releases URL */
export function getGithubReleasesUrl(): string {
  return `https://github.com/${GITHUB_CONFIG.owner}/${GITHUB_CONFIG.repo}/releases`
}
