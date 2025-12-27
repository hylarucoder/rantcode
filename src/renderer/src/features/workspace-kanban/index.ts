export { KanbanPanel } from './components/KanbanPanel'
export type { KanbanPanelProps } from './components/KanbanPanel'

export { KanbanColumn } from './components/KanbanColumn'
export { SortableTaskCard, TaskCardOverlay } from './components/TaskCard'
export { NewTaskDialog } from './components/NewTaskDialog'
export { KanbanProvider } from './components/KanbanContext'

export { useProjectKanbanStore } from './state/kanbanStore'
export { EMPTY_TASKS } from './state/kanbanStore'

export type { Task, TaskStatus, TaskPriority } from './types'
export { TASK_COLUMNS, PRIORITY_CONFIG } from './components/constants'
