/**
 * Board Types - 通用看板类型定义
 *
 * 用于 Kanban (Task) 和 TopicPool (Topic) 的统一抽象。
 */

import type { LucideIcon } from 'lucide-react'

// ─────────────────────────────────────────────────────────────────────────────
// Base Types
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 所有看板项必须实现的基础接口
 *
 * id 是文件路径，同时作为唯一标识符。
 */
export interface BoardItem<TStatus extends string = string> {
  id: string
  title: string
  status: TStatus
}

/**
 * 列配置
 */
export interface ColumnConfig<TStatus extends string> {
  id: TStatus
  label: string
  color: string
  icon: LucideIcon
}

/**
 * 状态转换规则
 */
export interface StatusTransitionConfig<TStatus extends string> {
  transitions: Record<TStatus, TStatus[]>
  canTransition: (from: TStatus, to: TStatus) => boolean
}

// ─────────────────────────────────────────────────────────────────────────────
// Callback Types
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 通用回调
 */
export interface BoardCallbacks<T extends BoardItem> {
  /** 点击标题或卡片的主要动作 */
  onPrimaryAction: (item: T) => void
  /** 状态变更 */
  onStatusChange: (item: T, status: T['status']) => void
  /** 删除（可选） */
  onDelete?: (item: T) => void
}

/**
 * 扩展菜单动作
 */
export interface BoardMenuAction<T> {
  id: string
  label: string
  icon?: LucideIcon
  onClick: (item: T) => void
  /** 是否显示此动作（可选，默认显示） */
  show?: (item: T) => boolean
  /** 是否为危险操作 */
  destructive?: boolean
}
