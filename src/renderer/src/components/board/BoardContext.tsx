/**
 * Board Context - 通用看板上下文
 *
 * 用于减少 props drilling，为 SortableCard 和 CardDropdownMenu 提供回调和配置。
 */

import { createContext, useContext, type ReactNode } from 'react'
import type {
  BoardItem,
  BoardCallbacks,
  BoardMenuAction,
  ColumnConfig,
  StatusTransitionConfig
} from './types'

// ─────────────────────────────────────────────────────────────────────────────
// Context Types
// ─────────────────────────────────────────────────────────────────────────────

export interface BoardContextValue<T extends BoardItem, TStatus extends string> {
  /** 列配置 */
  columns: ColumnConfig<TStatus>[]
  /** 状态转换规则 */
  statusConfig: StatusTransitionConfig<TStatus>
  /** 核心回调 */
  callbacks: BoardCallbacks<T>
  /** 扩展菜单动作（可选） */
  menuActions?: BoardMenuAction<T>[]
}

// ─────────────────────────────────────────────────────────────────────────────
// Context
// ─────────────────────────────────────────────────────────────────────────────

// 使用 any 创建 context，通过 useBoardContext 泛型约束类型
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const BoardContext = createContext<BoardContextValue<any, any> | null>(null)

/**
 * Hook to access Board context
 *
 * Returns null if used outside of BoardProvider (for overlay components)
 */
export function useBoardContext<T extends BoardItem, TStatus extends string>(): BoardContextValue<
  T,
  TStatus
> | null {
  return useContext(BoardContext) as BoardContextValue<T, TStatus> | null
}

// ─────────────────────────────────────────────────────────────────────────────
// Provider
// ─────────────────────────────────────────────────────────────────────────────

export interface BoardProviderProps<T extends BoardItem, TStatus extends string> {
  value: BoardContextValue<T, TStatus>
  children: ReactNode
}

/**
 * Board Provider - 包裹看板并提供回调和配置
 */
export function BoardProvider<T extends BoardItem, TStatus extends string>({
  value,
  children
}: BoardProviderProps<T, TStatus>) {
  return <BoardContext.Provider value={value}>{children}</BoardContext.Provider>
}
