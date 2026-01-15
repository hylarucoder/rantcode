export { KanbanPanel } from './components/KanbanPanel'

export { KanbanColumn } from './components/KanbanColumn'
export {
  SortableTaskCard,
  TaskCardOverlay,
  taskColumns,
  taskStatusConfig,
  createTaskCallbacks,
  createTaskMenuActions
} from './components/TaskCard'
export { NewTaskDialog } from './components/NewTaskDialog'

export { useProjectKanbanStore, EMPTY_TASKS } from '@renderer/store'

export type { Task, TaskStatus, TaskPriority } from '@shared/schemas/task'
export { TASK_COLUMNS, PRIORITY_CONFIG } from './components/constants'
