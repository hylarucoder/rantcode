import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { useThumbnailPoolStore } from './thumbnailPoolStore'
import type { Thumbnail } from '@/features/workspace/types'

const PROJECT_ID = 'project-test'

const mockThumbnail: Thumbnail = {
  id: 'thumb-1',
  title: 'Test Thumbnail',
  filePath: '/path/to/thumb.mdx',
  imagePath: '/path/to/image.png',
  status: 'draft',
  topicId: 'topic-1',
  createdAt: '2024-01-01',
  updatedAt: '2024-01-01'
}

beforeEach(() => {
  useThumbnailPoolStore.setState({ projects: {} })
})

afterEach(() => {
  useThumbnailPoolStore.setState({ projects: {} })
})

describe('useThumbnailPoolStore', () => {
  describe('initialization', () => {
    it('initializes project with default state', () => {
      const store = useThumbnailPoolStore.getState()
      store.ensure(PROJECT_ID)

      const project = useThumbnailPoolStore.getState().projects[PROJECT_ID]
      expect(project?.thumbnails).toEqual([])
      expect(project?.thumbnailsById).toEqual({})
      expect(project?.loading).toBe(true)
      expect(project?.activeId).toBe(null)
    })

    it('initializes with custom state', () => {
      const store = useThumbnailPoolStore.getState()
      store.ensure(PROJECT_ID, () => ({
        thumbnails: [mockThumbnail],
        activeId: mockThumbnail.id
      }))

      const project = useThumbnailPoolStore.getState().projects[PROJECT_ID]
      expect(project?.thumbnails).toHaveLength(1)
      expect(project?.activeId).toBe(mockThumbnail.id)
    })
  })

  describe('setLoading', () => {
    it('updates loading state', () => {
      const store = useThumbnailPoolStore.getState()
      store.ensure(PROJECT_ID)
      store.setLoading(PROJECT_ID, false)

      const project = useThumbnailPoolStore.getState().projects[PROJECT_ID]
      expect(project?.loading).toBe(false)
    })
  })

  describe('applyLoadedThumbnails', () => {
    it('loads thumbnails and builds index', () => {
      const store = useThumbnailPoolStore.getState()
      store.ensure(PROJECT_ID)

      const loaded: Thumbnail[] = [
        mockThumbnail,
        {
          ...mockThumbnail,
          id: 'thumb-2',
          title: 'Second Thumbnail'
        }
      ]

      store.applyLoadedThumbnails(PROJECT_ID, loaded)

      const project = useThumbnailPoolStore.getState().projects[PROJECT_ID]
      expect(project?.thumbnails).toHaveLength(2)
      expect(project?.thumbnailsById['thumb-1']).toEqual(mockThumbnail)
      expect(project?.thumbnailsById['thumb-2']).toBeDefined()
    })
  })

  describe('CRUD operations', () => {
    it('adds new thumbnail', () => {
      const store = useThumbnailPoolStore.getState()
      store.ensure(PROJECT_ID)
      store.setLoading(PROJECT_ID, false)

      store.addThumbnail(PROJECT_ID, mockThumbnail)

      const project = useThumbnailPoolStore.getState().projects[PROJECT_ID]
      expect(project?.thumbnails).toHaveLength(1)
      expect(project?.thumbnailsById[mockThumbnail.id]).toEqual(mockThumbnail)
    })

    it('updates existing thumbnail', () => {
      const store = useThumbnailPoolStore.getState()
      store.ensure(PROJECT_ID)
      store.addThumbnail(PROJECT_ID, mockThumbnail)

      store.updateThumbnail(PROJECT_ID, mockThumbnail.id, {
        title: 'Updated Title',
        status: 'selected'
      })

      const project = useThumbnailPoolStore.getState().projects[PROJECT_ID]
      const thumbnail = project?.thumbnailsById[mockThumbnail.id]
      expect(thumbnail?.title).toBe('Updated Title')
      expect(thumbnail?.status).toBe('selected')
    })

    it('removes thumbnail', () => {
      const store = useThumbnailPoolStore.getState()
      store.ensure(PROJECT_ID)
      store.addThumbnail(PROJECT_ID, mockThumbnail)

      store.removeThumbnail(PROJECT_ID, mockThumbnail.id)

      const project = useThumbnailPoolStore.getState().projects[PROJECT_ID]
      expect(project?.thumbnails).toHaveLength(0)
      expect(project?.thumbnailsById[mockThumbnail.id]).toBeUndefined()
    })
  })

  describe('setActiveId', () => {
    it('sets active thumbnail id', () => {
      const store = useThumbnailPoolStore.getState()
      store.ensure(PROJECT_ID)

      store.setActiveId(PROJECT_ID, mockThumbnail.id)

      const project = useThumbnailPoolStore.getState().projects[PROJECT_ID]
      expect(project?.activeId).toBe(mockThumbnail.id)
    })

    it('clears active id when set to null', () => {
      const store = useThumbnailPoolStore.getState()
      store.ensure(PROJECT_ID)
      store.setActiveId(PROJECT_ID, mockThumbnail.id)

      store.setActiveId(PROJECT_ID, null)

      const project = useThumbnailPoolStore.getState().projects[PROJECT_ID]
      expect(project?.activeId).toBe(null)
    })
  })

  describe('reset', () => {
    it('deletes project from store', () => {
      const store = useThumbnailPoolStore.getState()
      store.ensure(PROJECT_ID)
      store.addThumbnail(PROJECT_ID, mockThumbnail)
      store.setActiveId(PROJECT_ID, mockThumbnail.id)

      store.reset(PROJECT_ID)

      const project = useThumbnailPoolStore.getState().projects[PROJECT_ID]
      expect(project).toBeUndefined()
    })
  })

  describe('project isolation', () => {
    it('keeps different projects separate', () => {
      const store = useThumbnailPoolStore.getState()
      store.ensure('project-1')
      store.ensure('project-2')

      store.addThumbnail('project-1', mockThumbnail)

      const project1 = useThumbnailPoolStore.getState().projects['project-1']
      const project2 = useThumbnailPoolStore.getState().projects['project-2']

      expect(project1?.thumbnails).toHaveLength(1)
      expect(project2?.thumbnails).toHaveLength(0)
    })
  })
})
