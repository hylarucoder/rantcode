/**
 * 看板列组件
 *
 * 基于 BoardColumn 通用组件实现，专门用于任务看板。
 */

import { type Task } from '@shared/schemas/task'
import { BoardColumn } from '@/components/layout/BoardColumn'
import { TASK_COLUMNS } from './constants'
import { SortableTaskCard } from './TaskCard'

interface KanbanColumnProps {
  columnId: 'backlog' | 'todo' | 'doing' | 'in-review' | 'done' | 'canceled'
  tasks: Task[]
  activeId: string | null
}

export function KanbanColumn({ columnId, tasks, activeId }: KanbanColumnProps) {
  const columnConfig = TASK_COLUMNS.find((c) => c.id === columnId)

  if (!columnConfig) {
    return null
  }

  return (
    <BoardColumn
      columnId={columnId}
      items={tasks}
      activeId={activeId}
      columnConfig={columnConfig}
      renderCard={(task) => <SortableTaskCard key={task.id} task={task} />}
    />
  )
}
