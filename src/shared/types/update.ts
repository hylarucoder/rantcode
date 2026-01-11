/**
 * 更新渠道类型
 *
 * - stable: 稳定版本
 * - nightly: 每日构建版本
 */

export type UpdateChannel = 'stable' | 'nightly'

/** 向后兼容别名（用于 scripts/build-channel.ts） */
export type Channel = UpdateChannel
