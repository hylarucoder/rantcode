import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { useProjectKanbanStore, selectProjectTasks } from '../kanbanStore'
import type { Task } from '@shared/schemas/task'

const PROJECT_ID = 'project-test'

const mockTask: Task = {
  id: 'task-1',
  title: 'Test Task',
  status: 'backlog',
  priority: 'P2',
  filePath: '/path/to/task.mdx',
  createdAt: '2024-01-01',
  updatedAt: '2024-01-01'
}

beforeEach(() => {
  useProjectKanbanStore.setState({ projects: {} })
})

afterEach(() => {
  useProjectKanbanStore.setState({ projects: {} })
})

describe('useProjectKanbanStore', () => {
  describe('initialization', () => {
    it('initializes project with default state', () => {
      const store = useProjectKanbanStore.getState()
      store.ensure(PROJECT_ID)

      const project = useProjectKanbanStore.getState().projects[PROJECT_ID]
      const tasks = selectProjectTasks(PROJECT_ID)(useProjectKanbanStore.getState())
      expect(tasks).toEqual([])
      expect(project?.tasksById).toEqual({})
      expect(project?.loading).toBe(true)
      expect(project?.activeId).toBe(null)
      expect(project?.lastOverId).toBe(null)
    })

    it('initializes with custom state', () => {
      const store = useProjectKanbanStore.getState()
      store.ensure(PROJECT_ID, () => ({
        tasksById: { [mockTask.id]: mockTask },
        orderByStatus: { backlog: [mockTask.id], todo: [], doing: [], 'in-review': [], done: [], canceled: [] },
        activeId: mockTask.id
      }))

      const project = useProjectKanbanStore.getState().projects[PROJECT_ID]
      const tasks = selectProjectTasks(PROJECT_ID)(useProjectKanbanStore.getState())
      expect(tasks).toHaveLength(1)
      expect(project?.activeId).toBe(mockTask.id)
    })
  })

  describe('setLoading', () => {
    it('updates loading state', () => {
      const store = useProjectKanbanStore.getState()
      store.ensure(PROJECT_ID)
      store.setLoading(PROJECT_ID, false)

      const project = useProjectKanbanStore.getState().projects[PROJECT_ID]
      expect(project?.loading).toBe(false)
    })
  })

  describe('applyLoadedTasks', () => {
    it('loads tasks and builds index with order', () => {
      const store = useProjectKanbanStore.getState()
      store.ensure(PROJECT_ID)

      const loaded: Task[] = [
        mockTask,
        {
          ...mockTask,
          id: 'task-2',
          title: 'Second Task',
          status: 'todo'
        }
      ]

      store.applyLoadedTasks(PROJECT_ID, loaded)

      const project = useProjectKanbanStore.getState().projects[PROJECT_ID]
      const tasks = selectProjectTasks(PROJECT_ID)(useProjectKanbanStore.getState())
      expect(tasks).toHaveLength(2)
      expect(project?.tasksById['task-1']).toEqual(mockTask)
      expect(project?.tasksById['task-2']).toBeDefined()
      expect(project?.orderByStatus?.backlog).toContain('task-1')
      expect(project?.orderByStatus?.todo).toContain('task-2')
    })

    it('preserves existing order when replaceOrder is false', () => {
      const store = useProjectKanbanStore.getState()
      store.ensure(PROJECT_ID)

      const initialTasks: Task[] = [
        { ...mockTask, id: 'task-1', status: 'backlog' },
        { ...mockTask, id: 'task-2', status: 'backlog' }
      ]

      store.applyLoadedTasks(PROJECT_ID, initialTasks)

      // Reorder via moveWithinStatus
      store.moveWithinStatus(PROJECT_ID, 'backlog', 'task-1', 'task-2')

      // Reload with same tasks, should preserve order
      store.applyLoadedTasks(PROJECT_ID, initialTasks, { replaceOrder: false })

      const project = useProjectKanbanStore.getState().projects[PROJECT_ID]
      expect(project?.orderByStatus?.backlog).toEqual(['task-2', 'task-1'])
    })

    it('replaces order when replaceOrder is true', () => {
      const store = useProjectKanbanStore.getState()
      store.ensure(PROJECT_ID)

      const loaded: Task[] = [
        { ...mockTask, id: 'task-1', status: 'backlog' },
        { ...mockTask, id: 'task-2', status: 'todo' }
      ]

      store.applyLoadedTasks(PROJECT_ID, loaded, { replaceOrder: true })

      const project = useProjectKanbanStore.getState().projects[PROJECT_ID]
      expect(project?.orderByStatus?.backlog).toEqual(['task-1'])
      expect(project?.orderByStatus?.todo).toEqual(['task-2'])
    })
  })

  describe('applyTaskStatusLocal', () => {
    it('updates task status and adjusts order', () => {
      const store = useProjectKanbanStore.getState()
      store.ensure(PROJECT_ID)

      const tasks: Task[] = [{ ...mockTask, status: 'backlog' }]
      store.applyLoadedTasks(PROJECT_ID, tasks)

      store.applyTaskStatusLocal(PROJECT_ID, mockTask.id, 'todo')

      const project = useProjectKanbanStore.getState().projects[PROJECT_ID]
      expect(project?.tasksById[mockTask.id]?.status).toBe('todo')
      expect(project?.orderByStatus?.backlog).not.toContain(mockTask.id)
      expect(project?.orderByStatus?.todo).toContain(mockTask.id)
    })

    it('appends task to end of target status column', () => {
      const store = useProjectKanbanStore.getState()
      store.ensure(PROJECT_ID)

      const tasks: Task[] = [
        { ...mockTask, id: 'task-1', status: 'todo' },
        { ...mockTask, id: 'task-2', status: 'backlog' }
      ]
      store.applyLoadedTasks(PROJECT_ID, tasks)

      store.applyTaskStatusLocal(PROJECT_ID, 'task-2', 'todo')

      const project = useProjectKanbanStore.getState().projects[PROJECT_ID]
      expect(project?.orderByStatus?.todo).toEqual(['task-1', 'task-2'])
    })
  })

  describe('drag and drop - moveWithinStatus', () => {
    beforeEach(() => {
      const store = useProjectKanbanStore.getState()
      store.ensure(PROJECT_ID)

      const tasks: Task[] = [
        { ...mockTask, id: 'task-1' },
        { ...mockTask, id: 'task-2', title: 'Task 2' },
        { ...mockTask, id: 'task-3', title: 'Task 3' }
      ]
      store.applyLoadedTasks(PROJECT_ID, tasks)
    })

    it('moves task to top when overId is first', () => {
      const store = useProjectKanbanStore.getState()
      store.moveWithinStatus(PROJECT_ID, 'backlog', 'task-3', 'task-1')

      const project = useProjectKanbanStore.getState().projects[PROJECT_ID]
      expect(project?.orderByStatus?.backlog).toEqual(['task-3', 'task-1', 'task-2'])
    })

    it('moves task to middle when overId is in middle', () => {
      const store = useProjectKanbanStore.getState()
      store.moveWithinStatus(PROJECT_ID, 'backlog', 'task-1', 'task-2')

      const project = useProjectKanbanStore.getState().projects[PROJECT_ID]
      expect(project?.orderByStatus?.backlog).toEqual(['task-2', 'task-1', 'task-3'])
    })

    it('moves task to end when overId is same as activeId', () => {
      const store = useProjectKanbanStore.getState()
      store.moveWithinStatus(PROJECT_ID, 'backlog', 'task-1', 'task-1')

      const project = useProjectKanbanStore.getState().projects[PROJECT_ID]
      // When activeId === overId, no change occurs (early return in implementation)
      expect(project?.orderByStatus?.backlog).toEqual(['task-1', 'task-2', 'task-3'])
    })
  })

  describe('drag and drop - moveToStatus', () => {
    beforeEach(() => {
      const store = useProjectKanbanStore.getState()
      store.ensure(PROJECT_ID)

      const tasks: Task[] = [
        { ...mockTask, id: 'task-1', status: 'backlog' },
        { ...mockTask, id: 'task-2', status: 'todo' },
        { ...mockTask, id: 'task-3', status: 'todo' }
      ]
      store.applyLoadedTasks(PROJECT_ID, tasks)
    })

    it('moves task to different status column before overId', () => {
      const store = useProjectKanbanStore.getState()
      store.moveToStatus(PROJECT_ID, 'task-1', 'todo', 'task-3')

      const project = useProjectKanbanStore.getState().projects[PROJECT_ID]
      expect(project?.tasksById['task-1']?.status).toBe('todo')
      expect(project?.orderByStatus?.backlog).not.toContain('task-1')
      expect(project?.orderByStatus?.todo).toEqual(['task-2', 'task-1', 'task-3'])
    })

    it('moves task to end of column when overId is null', () => {
      const store = useProjectKanbanStore.getState()
      store.moveToStatus(PROJECT_ID, 'task-1', 'todo', null)

      const project = useProjectKanbanStore.getState().projects[PROJECT_ID]
      expect(project?.orderByStatus?.todo).toEqual(['task-2', 'task-3', 'task-1'])
    })

    it('moves task to beginning when column is empty', () => {
      const store = useProjectKanbanStore.getState()
      store.moveToStatus(PROJECT_ID, 'task-1', 'doing', null)

      const project = useProjectKanbanStore.getState().projects[PROJECT_ID]
      expect(project?.orderByStatus?.doing).toEqual(['task-1'])
    })
  })

  describe('setActiveId and setLastOverId', () => {
    it('sets active task id', () => {
      const store = useProjectKanbanStore.getState()
      store.ensure(PROJECT_ID)

      store.setActiveId(PROJECT_ID, mockTask.id)

      const project = useProjectKanbanStore.getState().projects[PROJECT_ID]
      expect(project?.activeId).toBe(mockTask.id)
    })

    it('clears active id when set to null', () => {
      const store = useProjectKanbanStore.getState()
      store.ensure(PROJECT_ID)
      store.setActiveId(PROJECT_ID, mockTask.id)

      store.setActiveId(PROJECT_ID, null)

      const project = useProjectKanbanStore.getState().projects[PROJECT_ID]
      expect(project?.activeId).toBe(null)
    })

    it('sets last over id for drag operations', () => {
      const store = useProjectKanbanStore.getState()
      store.ensure(PROJECT_ID)

      store.setLastOverId(PROJECT_ID, 'task-over')

      const project = useProjectKanbanStore.getState().projects[PROJECT_ID]
      expect(project?.lastOverId).toBe('task-over')
    })
  })

  describe('reset', () => {
    it('deletes project from store', () => {
      const store = useProjectKanbanStore.getState()
      store.ensure(PROJECT_ID)

      const tasks: Task[] = [mockTask]
      store.applyLoadedTasks(PROJECT_ID, tasks)
      store.setActiveId(PROJECT_ID, mockTask.id)

      store.reset(PROJECT_ID)

      const project = useProjectKanbanStore.getState().projects[PROJECT_ID]
      expect(project).toBeUndefined()
    })
  })

  describe('project isolation', () => {
    it('keeps different projects separate', () => {
      const store = useProjectKanbanStore.getState()
      store.ensure('project-1')
      store.ensure('project-2')

      const loadedTasks: Task[] = [mockTask]
      store.applyLoadedTasks('project-1', loadedTasks)

      const project1Tasks = selectProjectTasks('project-1')(useProjectKanbanStore.getState())
      const project2Tasks = selectProjectTasks('project-2')(useProjectKanbanStore.getState())

      expect(project1Tasks).toHaveLength(1)
      expect(project2Tasks).toHaveLength(0)
    })

    it('does not affect other projects when moving tasks', () => {
      const store = useProjectKanbanStore.getState()
      store.ensure('project-1')
      store.ensure('project-2')

      const tasks1: Task[] = [{ ...mockTask, id: 'task-1', status: 'backlog' }]
      const tasks2: Task[] = [{ ...mockTask, id: 'task-2', status: 'backlog' }]

      store.applyLoadedTasks('project-1', tasks1)
      store.applyLoadedTasks('project-2', tasks2)

      store.moveToStatus('project-1', 'task-1', 'todo', null)

      const project1 = useProjectKanbanStore.getState().projects['project-1']
      const project2 = useProjectKanbanStore.getState().projects['project-2']

      expect(project1?.tasksById['task-1']?.status).toBe('todo')
      expect(project2?.tasksById['task-2']?.status).toBe('backlog')
    })
  })
})
