/**
 * 更新渠道类型
 *
 * - stable: 稳定版本
 * - nightly: 每日构建版本
 */

export type UpdateChannel = 'stable' | 'nightly'

/**
 * @deprecated Use UpdateChannel instead. This alias is kept for backwards compatibility.
 */
export type Channel = UpdateChannel
