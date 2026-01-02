/**
 * Kanban Context - 提供看板操作的回调函数
 *
 * 用于减少 props drilling，避免将回调函数层层传递。
 */

import { createContext, useContext, type ReactNode } from 'react'
import type { Task, TaskStatus } from '@shared/schemas/task'

export interface KanbanContextValue {
  /** 打开文件 */
  onOpenFile: (filePath: string) => void
  /** 与文件聊天（可选） */
  onChatWithFile?: (filePath: string) => void
  /** 更改任务状态 */
  onStatusChange: (task: Task, newStatus: TaskStatus) => void
  /** 删除任务（可选） */
  onDelete?: (task: Task) => void
}

export const KanbanContext = createContext<KanbanContextValue | null>(null)

/**
 * Hook to access Kanban context
 * Returns null if used outside of KanbanProvider (for components like TaskCardOverlay)
 */
export function useKanbanContext(): KanbanContextValue | null {
  return useContext(KanbanContext)
}

/**
 * Kanban Provider - 包裹看板并提供回调函数
 */
export function KanbanProvider({
  value,
  children
}: {
  value: KanbanContextValue
  children: ReactNode
}) {
  return <KanbanContext.Provider value={value}>{children}</KanbanContext.Provider>
}
