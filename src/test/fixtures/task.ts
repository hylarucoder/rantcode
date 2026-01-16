/**
 * Task / Kanban Test Fixtures
 */

export type TaskStatus = 'backlog' | 'todo' | 'in_progress' | 'done'
export type TaskPriority = 'low' | 'medium' | 'high'

export interface TaskFixture {
  id: string
  title: string
  description?: string
  status: TaskStatus
  priority: TaskPriority
  tags: string[]
  createdAt: number
  updatedAt: number
  dueDate?: number
  assignee?: string
}

let taskCounter = 0

export function createTaskFixture(overrides: Partial<TaskFixture> = {}): TaskFixture {
  taskCounter++
  const now = Date.now()
  return {
    id: `task-${taskCounter}`,
    title: `Test Task ${taskCounter}`,
    description: `Task description ${taskCounter}`,
    status: 'todo',
    priority: 'medium',
    tags: [],
    createdAt: now,
    updatedAt: now,
    ...overrides
  }
}

export function createTaskFixtures(
  count: number,
  overrides: Partial<TaskFixture> = {}
): TaskFixture[] {
  return Array.from({ length: count }, () => createTaskFixture(overrides))
}

export function createKanbanBoard(): Record<TaskStatus, TaskFixture[]> {
  return {
    backlog: createTaskFixtures(2, { status: 'backlog' }),
    todo: createTaskFixtures(3, { status: 'todo' }),
    in_progress: createTaskFixtures(1, { status: 'in_progress' }),
    done: createTaskFixtures(2, { status: 'done' })
  }
}

export function resetTaskCounter(): void {
  taskCounter = 0
}
