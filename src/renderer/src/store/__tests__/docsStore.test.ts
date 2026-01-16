import { describe, expect, it, beforeEach } from 'vitest'
import { useDocsStore } from '../docsStore'

describe('useDocsStore', () => {
  beforeEach(() => {
    useDocsStore.setState({ files: {}, statuses: {} })
  })

  describe('handleEvent', () => {
    describe('ready event', () => {
      it('sets project status to ready', () => {
        const store = useDocsStore.getState()

        store.handleEvent({ kind: 'ready', vaultId: 'vault-1', root: '/path' })

        const status = useDocsStore.getState().statuses['vault-1']
        expect(status?.ready).toBe(true)
      })

      it('increments structureVersion on ready', () => {
        const store = useDocsStore.getState()

        store.handleEvent({ kind: 'ready', vaultId: 'vault-1', root: '/path' })
        const version1 = useDocsStore.getState().statuses['vault-1']?.structureVersion

        store.handleEvent({ kind: 'ready', vaultId: 'vault-1', root: '/path' })
        const version2 = useDocsStore.getState().statuses['vault-1']?.structureVersion

        expect(version2).toBe((version1 ?? 0) + 1)
      })

      it('uses default project key for undefined vaultId', () => {
        const store = useDocsStore.getState()

        store.handleEvent({ kind: 'ready', vaultId: undefined, root: '/path' })

        const status = useDocsStore.getState().statuses['__default__']
        expect(status?.ready).toBe(true)
      })
    })

    describe('error event', () => {
      it('sets project status to not ready with error message', () => {
        const store = useDocsStore.getState()

        store.handleEvent({ kind: 'error', vaultId: 'vault-1', message: 'Watch failed' })

        const status = useDocsStore.getState().statuses['vault-1']
        expect(status?.ready).toBe(false)
        expect(status?.error).toBe('Watch failed')
      })

      it('preserves structureVersion on error', () => {
        const store = useDocsStore.getState()

        store.handleEvent({ kind: 'ready', vaultId: 'vault-1', root: '/path' })
        const versionBefore = useDocsStore.getState().statuses['vault-1']?.structureVersion

        store.handleEvent({ kind: 'error', vaultId: 'vault-1', message: 'Error' })
        const versionAfter = useDocsStore.getState().statuses['vault-1']?.structureVersion

        expect(versionAfter).toBe(versionBefore)
      })
    })

    describe('file events', () => {
      it('adds new file on add event', () => {
        const store = useDocsStore.getState()

        store.handleEvent({
          kind: 'file',
          vaultId: 'vault-1',
          changeType: 'add',
          path: 'docs/readme.md',
          content: '# Hello',
          updatedAt: 1000
        })

        const files = useDocsStore.getState().files
        expect(files['vault-1::docs/readme.md']).toEqual({
          vaultId: 'vault-1',
          path: 'docs/readme.md',
          content: '# Hello',
          updatedAt: 1000
        })
      })

      it('increments structureVersion on add event', () => {
        const store = useDocsStore.getState()
        store.handleEvent({ kind: 'ready', vaultId: 'vault-1', root: '/path' })
        const versionBefore = useDocsStore.getState().statuses['vault-1']?.structureVersion

        store.handleEvent({
          kind: 'file',
          vaultId: 'vault-1',
          changeType: 'add',
          path: 'new-file.md',
          updatedAt: Date.now()
        })

        const versionAfter = useDocsStore.getState().statuses['vault-1']?.structureVersion
        expect(versionAfter).toBe((versionBefore ?? 0) + 1)
      })

      it('updates file content on change event', () => {
        const store = useDocsStore.getState()

        store.handleEvent({
          kind: 'file',
          vaultId: 'vault-1',
          changeType: 'add',
          path: 'file.md',
          content: 'Original',
          updatedAt: 1000
        })

        store.handleEvent({
          kind: 'file',
          vaultId: 'vault-1',
          changeType: 'change',
          path: 'file.md',
          content: 'Updated',
          updatedAt: 2000
        })

        const file = useDocsStore.getState().files['vault-1::file.md']
        expect(file?.content).toBe('Updated')
      })

      it('does not increment structureVersion on change event', () => {
        const store = useDocsStore.getState()

        store.handleEvent({
          kind: 'file',
          vaultId: 'vault-1',
          changeType: 'add',
          path: 'file.md',
          updatedAt: 1000
        })
        const versionBefore = useDocsStore.getState().statuses['vault-1']?.structureVersion

        store.handleEvent({
          kind: 'file',
          vaultId: 'vault-1',
          changeType: 'change',
          path: 'file.md',
          content: 'New content',
          updatedAt: 2000
        })

        const versionAfter = useDocsStore.getState().statuses['vault-1']?.structureVersion
        expect(versionAfter).toBe(versionBefore)
      })

      it('removes file on unlink event', () => {
        const store = useDocsStore.getState()

        store.handleEvent({
          kind: 'file',
          vaultId: 'vault-1',
          changeType: 'add',
          path: 'file.md',
          content: 'Content',
          updatedAt: 1000
        })

        store.handleEvent({
          kind: 'file',
          vaultId: 'vault-1',
          changeType: 'unlink',
          path: 'file.md',
          updatedAt: 2000
        })

        const files = useDocsStore.getState().files
        expect(files['vault-1::file.md']).toBeUndefined()
      })

      it('increments structureVersion on unlink event', () => {
        const store = useDocsStore.getState()

        store.handleEvent({
          kind: 'file',
          vaultId: 'vault-1',
          changeType: 'add',
          path: 'file.md',
          updatedAt: 1000
        })
        const versionBefore = useDocsStore.getState().statuses['vault-1']?.structureVersion

        store.handleEvent({
          kind: 'file',
          vaultId: 'vault-1',
          changeType: 'unlink',
          path: 'file.md',
          updatedAt: 2000
        })

        const versionAfter = useDocsStore.getState().statuses['vault-1']?.structureVersion
        expect(versionAfter).toBe((versionBefore ?? 0) + 1)
      })

      it('does not modify state when unlinking non-existent file', () => {
        const store = useDocsStore.getState()
        const stateBefore = useDocsStore.getState()

        store.handleEvent({
          kind: 'file',
          vaultId: 'vault-1',
          changeType: 'unlink',
          path: 'non-existent.md',
          updatedAt: 1000
        })

        const stateAfter = useDocsStore.getState()
        expect(stateAfter).toBe(stateBefore)
      })

      it('preserves previous content when event has no content', () => {
        const store = useDocsStore.getState()

        store.handleEvent({
          kind: 'file',
          vaultId: 'vault-1',
          changeType: 'add',
          path: 'file.md',
          content: 'Original content',
          updatedAt: 1000
        })

        store.handleEvent({
          kind: 'file',
          vaultId: 'vault-1',
          changeType: 'change',
          path: 'file.md',
          updatedAt: 2000
        })

        const file = useDocsStore.getState().files['vault-1::file.md']
        expect(file?.content).toBe('Original content')
        expect(file?.updatedAt).toBe(2000)
      })

      it('skips update when content and updatedAt are unchanged', () => {
        const store = useDocsStore.getState()

        store.handleEvent({
          kind: 'file',
          vaultId: 'vault-1',
          changeType: 'add',
          path: 'file.md',
          content: 'Content',
          updatedAt: 1000
        })

        const stateBefore = useDocsStore.getState()

        store.handleEvent({
          kind: 'file',
          vaultId: 'vault-1',
          changeType: 'change',
          path: 'file.md',
          content: 'Content',
          updatedAt: 1000
        })

        const stateAfter = useDocsStore.getState()
        expect(stateAfter).toBe(stateBefore)
      })
    })
  })

  describe('setInitialContent', () => {
    it('sets file content', () => {
      const store = useDocsStore.getState()

      store.setInitialContent('vault-1', 'file.md', 'Initial content')

      const file = useDocsStore.getState().files['vault-1::file.md']
      expect(file?.content).toBe('Initial content')
    })

    it('sets project status to ready', () => {
      const store = useDocsStore.getState()

      store.setInitialContent('vault-1', 'file.md', 'Content')

      const status = useDocsStore.getState().statuses['vault-1']
      expect(status?.ready).toBe(true)
    })

    it('does not modify state when content is not a string', () => {
      const store = useDocsStore.getState()
      const stateBefore = useDocsStore.getState()

      store.setInitialContent('vault-1', 'file.md', undefined)

      const stateAfter = useDocsStore.getState()
      expect(stateAfter).toBe(stateBefore)
    })

    it('uses default project key for undefined vaultId', () => {
      const store = useDocsStore.getState()

      store.setInitialContent(undefined, 'file.md', 'Content')

      const file = useDocsStore.getState().files['__default__::file.md']
      expect(file?.content).toBe('Content')
    })
  })

  describe('clearProject', () => {
    it('removes all files for a project', () => {
      const store = useDocsStore.getState()

      store.handleEvent({
        kind: 'file',
        vaultId: 'vault-1',
        changeType: 'add',
        path: 'file1.md',
        updatedAt: 1000
      })
      store.handleEvent({
        kind: 'file',
        vaultId: 'vault-1',
        changeType: 'add',
        path: 'file2.md',
        updatedAt: 1000
      })
      store.handleEvent({
        kind: 'file',
        vaultId: 'vault-2',
        changeType: 'add',
        path: 'other.md',
        updatedAt: 1000
      })

      store.clearProject('vault-1')

      const files = useDocsStore.getState().files
      expect(files['vault-1::file1.md']).toBeUndefined()
      expect(files['vault-1::file2.md']).toBeUndefined()
      expect(files['vault-2::other.md']).toBeDefined()
    })

    it('removes project status', () => {
      const store = useDocsStore.getState()

      store.handleEvent({ kind: 'ready', vaultId: 'vault-1', root: '/path' })
      store.clearProject('vault-1')

      const statuses = useDocsStore.getState().statuses
      expect(statuses['vault-1']).toBeUndefined()
    })

    it('does not modify state when project has no files and no status', () => {
      const store = useDocsStore.getState()
      const stateBefore = useDocsStore.getState()

      store.clearProject('non-existent')

      const stateAfter = useDocsStore.getState()
      expect(stateAfter).toBe(stateBefore)
    })
  })
})
