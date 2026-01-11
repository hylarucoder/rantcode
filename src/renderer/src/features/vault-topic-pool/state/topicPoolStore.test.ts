import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { useTopicPoolStore, selectProjectTopics } from './topicPoolStore'
import type { Topic } from '@/features/workspace/types'

const PROJECT_ID = 'project-test'

const mockTopic: Topic = {
  id: 'topic-1',
  title: 'Test Topic',
  status: 'idea',
  filePath: '/path/to/topic.mdx',
  createdAt: '2024-01-01',
  updatedAt: '2024-01-01'
}

beforeEach(() => {
  useTopicPoolStore.setState({ projects: {} })
})

afterEach(() => {
  useTopicPoolStore.setState({ projects: {} })
})

describe('useTopicPoolStore', () => {
  describe('initialization', () => {
    it('initializes project with default state', () => {
      const store = useTopicPoolStore.getState()
      store.ensure(PROJECT_ID)

      const project = useTopicPoolStore.getState().projects[PROJECT_ID]
      const topics = selectProjectTopics(PROJECT_ID)(useTopicPoolStore.getState())
      expect(topics).toEqual([])
      expect(project?.topicsById).toEqual({})
      expect(project?.loading).toBe(true)
      expect(project?.activeId).toBe(null)
    })

    it('initializes with custom state', () => {
      const store = useTopicPoolStore.getState()
      store.ensure(PROJECT_ID, () => ({
        topicsById: { [mockTopic.id]: mockTopic },
        orderByStatus: { idea: [mockTopic.id], validated: [], scheduled: [], 'in-progress': [], published: [], archived: [] },
        activeId: mockTopic.id
      }))

      const project = useTopicPoolStore.getState().projects[PROJECT_ID]
      const topics = selectProjectTopics(PROJECT_ID)(useTopicPoolStore.getState())
      expect(topics).toHaveLength(1)
      expect(project?.activeId).toBe(mockTopic.id)
    })
  })

  describe('setLoading', () => {
    it('updates loading state', () => {
      const store = useTopicPoolStore.getState()
      store.ensure(PROJECT_ID)
      store.setLoading(PROJECT_ID, false)

      const project = useTopicPoolStore.getState().projects[PROJECT_ID]
      expect(project?.loading).toBe(false)
    })
  })

  describe('applyLoadedTopics', () => {
    it('loads topics and builds index with order', () => {
      const store = useTopicPoolStore.getState()
      store.ensure(PROJECT_ID)

      const loaded: Topic[] = [
        mockTopic,
        {
          ...mockTopic,
          id: 'topic-2',
          title: 'Second Topic',
          status: 'validated'
        }
      ]

      store.applyLoadedTopics(PROJECT_ID, loaded)

      const project = useTopicPoolStore.getState().projects[PROJECT_ID]
      const topics = selectProjectTopics(PROJECT_ID)(useTopicPoolStore.getState())
      expect(topics).toHaveLength(2)
      expect(project?.topicsById['topic-1']).toEqual(mockTopic)
      expect(project?.topicsById['topic-2']).toBeDefined()
      expect(project?.orderByStatus?.idea).toContain('topic-1')
      expect(project?.orderByStatus?.validated).toContain('topic-2')
    })

    it('replaces order when replaceOrder is true', () => {
      const store = useTopicPoolStore.getState()
      store.ensure(PROJECT_ID)

      const loaded: Topic[] = [
        { ...mockTopic, id: 'topic-1', status: 'idea' },
        { ...mockTopic, id: 'topic-2', status: 'validated' }
      ]

      store.applyLoadedTopics(PROJECT_ID, loaded, { replaceOrder: true })

      const project = useTopicPoolStore.getState().projects[PROJECT_ID]
      expect(project?.orderByStatus?.idea).toEqual(['topic-1'])
      expect(project?.orderByStatus?.validated).toEqual(['topic-2'])
    })
  })

  describe('applyTopicStatusLocal', () => {
    it('updates topic status and adjusts order', () => {
      const store = useTopicPoolStore.getState()
      store.ensure(PROJECT_ID)
      store.addTopicLocal(PROJECT_ID, mockTopic)

      store.applyTopicStatusLocal(PROJECT_ID, mockTopic.id, 'validated')

      const project = useTopicPoolStore.getState().projects[PROJECT_ID]
      expect(project?.topicsById[mockTopic.id]?.status).toBe('validated')
      expect(project?.orderByStatus?.idea).not.toContain(mockTopic.id)
      expect(project?.orderByStatus?.validated).toContain(mockTopic.id)
    })
  })

  describe('CRUD operations', () => {
    it('adds new topic', () => {
      const store = useTopicPoolStore.getState()
      store.ensure(PROJECT_ID)
      store.setLoading(PROJECT_ID, false)

      store.addTopicLocal(PROJECT_ID, mockTopic)

      const project = useTopicPoolStore.getState().projects[PROJECT_ID]
      const topics = selectProjectTopics(PROJECT_ID)(useTopicPoolStore.getState())
      expect(topics).toHaveLength(1)
      expect(project?.topicsById[mockTopic.id]).toEqual(mockTopic)
      expect(project?.orderByStatus?.idea).toContain(mockTopic.id)
    })

    it('updates existing topic', () => {
      const store = useTopicPoolStore.getState()
      store.ensure(PROJECT_ID)
      store.addTopicLocal(PROJECT_ID, mockTopic)

      store.updateTopicLocal(PROJECT_ID, mockTopic.id, {
        title: 'Updated Title',
        status: 'validated'
      })

      const project = useTopicPoolStore.getState().projects[PROJECT_ID]
      const topic = project?.topicsById[mockTopic.id]
      expect(topic?.title).toBe('Updated Title')
      expect(topic?.status).toBe('validated')
    })

    it('removes topic', () => {
      const store = useTopicPoolStore.getState()
      store.ensure(PROJECT_ID)
      store.addTopicLocal(PROJECT_ID, mockTopic)

      store.removeTopicLocal(PROJECT_ID, mockTopic.id)

      const project = useTopicPoolStore.getState().projects[PROJECT_ID]
      const topics = selectProjectTopics(PROJECT_ID)(useTopicPoolStore.getState())
      expect(topics).toHaveLength(0)
      expect(project?.topicsById[mockTopic.id]).toBeUndefined()
      expect(project?.orderByStatus?.idea).not.toContain(mockTopic.id)
    })
  })

  describe('drag and drop - moveWithinStatus', () => {
    beforeEach(() => {
      const store = useTopicPoolStore.getState()
      store.ensure(PROJECT_ID)
      store.addTopicLocal(PROJECT_ID, { ...mockTopic, id: 'topic-1' })
      store.addTopicLocal(PROJECT_ID, { ...mockTopic, id: 'topic-2', title: 'Topic 2' })
      store.addTopicLocal(PROJECT_ID, { ...mockTopic, id: 'topic-3', title: 'Topic 3' })
    })

    it('moves topic within same status column', () => {
      const store = useTopicPoolStore.getState()
      store.moveWithinStatus(PROJECT_ID, 'idea', 'topic-1', 'topic-3')

      const project = useTopicPoolStore.getState().projects[PROJECT_ID]
      expect(project?.orderByStatus?.idea).toEqual(['topic-2', 'topic-3', 'topic-1'])
    })
  })

  describe('drag and drop - moveToStatus', () => {
    beforeEach(() => {
      const store = useTopicPoolStore.getState()
      store.ensure(PROJECT_ID)
      store.addTopicLocal(PROJECT_ID, { ...mockTopic, id: 'topic-1', status: 'idea' })
      store.addTopicLocal(PROJECT_ID, { ...mockTopic, id: 'topic-2', status: 'validated' })
    })

    it('moves topic to different status column', () => {
      const store = useTopicPoolStore.getState()
      store.moveToStatus(PROJECT_ID, 'topic-1', 'validated', 'topic-2')

      const project = useTopicPoolStore.getState().projects[PROJECT_ID]
      expect(project?.topicsById['topic-1']?.status).toBe('validated')
      expect(project?.orderByStatus?.idea).not.toContain('topic-1')
      expect(project?.orderByStatus?.validated).toEqual(['topic-1', 'topic-2'])
    })

    it('moves topic to end of column when overId is null', () => {
      const store = useTopicPoolStore.getState()
      store.moveToStatus(PROJECT_ID, 'topic-1', 'validated', null)

      const project = useTopicPoolStore.getState().projects[PROJECT_ID]
      expect(project?.orderByStatus?.validated).toEqual(['topic-2', 'topic-1'])
    })
  })

  describe('setActiveId and setLastOverId', () => {
    it('sets active topic id', () => {
      const store = useTopicPoolStore.getState()
      store.ensure(PROJECT_ID)

      store.setActiveId(PROJECT_ID, mockTopic.id)

      const project = useTopicPoolStore.getState().projects[PROJECT_ID]
      expect(project?.activeId).toBe(mockTopic.id)
    })

    it('sets last over id for drag operations', () => {
      const store = useTopicPoolStore.getState()
      store.ensure(PROJECT_ID)

      store.setLastOverId(PROJECT_ID, 'topic-over')

      const project = useTopicPoolStore.getState().projects[PROJECT_ID]
      expect(project?.lastOverId).toBe('topic-over')
    })
  })

  describe('project isolation', () => {
    it('keeps different projects separate', () => {
      const store = useTopicPoolStore.getState()
      store.ensure('project-1')
      store.ensure('project-2')

      store.addTopicLocal('project-1', mockTopic)

      const topics1 = selectProjectTopics('project-1')(useTopicPoolStore.getState())
      const topics2 = selectProjectTopics('project-2')(useTopicPoolStore.getState())

      expect(topics1).toHaveLength(1)
      expect(topics2).toHaveLength(0)
    })
  })
})
