import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { useQuickAssistantStore } from '../assistantStore'

/**
 * QuickAssistantStore Tests
 *
 * Tests for the global quick assistant panel state management,
 * including panel visibility, project selection, and panel width.
 */

beforeEach(() => {
  // Reset store to initial state
  useQuickAssistantStore.setState({
    isOpen: false,
    selectedProjectId: null,
    panelWidth: 420,
    referenceFilePath: null,
    initialPrompt: null
  })
})

afterEach(() => {
  // Clean up after each test
  useQuickAssistantStore.setState({
    isOpen: false,
    selectedProjectId: null,
    panelWidth: 420,
    referenceFilePath: null,
    initialPrompt: null
  })
})

describe('useQuickAssistantStore', () => {
  describe('panel visibility', () => {
    it('starts with panel closed', () => {
      const state = useQuickAssistantStore.getState()
      expect(state.isOpen).toBe(false)
    })

    it('opens panel via open()', () => {
      const store = useQuickAssistantStore.getState()
      store.open()

      expect(useQuickAssistantStore.getState().isOpen).toBe(true)
    })

    it('closes panel via close()', () => {
      useQuickAssistantStore.setState({ isOpen: true })
      const store = useQuickAssistantStore.getState()
      store.close()

      expect(useQuickAssistantStore.getState().isOpen).toBe(false)
    })

    it('toggles panel state', () => {
      const store = useQuickAssistantStore.getState()

      // Toggle on
      store.toggle()
      expect(useQuickAssistantStore.getState().isOpen).toBe(true)

      // Toggle off
      store.toggle()
      expect(useQuickAssistantStore.getState().isOpen).toBe(false)
    })

    it('clears referenceFilePath when closing', () => {
      useQuickAssistantStore.setState({
        isOpen: true,
        referenceFilePath: '/path/to/file.md'
      })

      useQuickAssistantStore.getState().close()

      const state = useQuickAssistantStore.getState()
      expect(state.isOpen).toBe(false)
      expect(state.referenceFilePath).toBe(null)
    })

    it('clears initialPrompt when closing', () => {
      useQuickAssistantStore.setState({
        isOpen: true,
        initialPrompt: 'Create a new feature'
      })

      useQuickAssistantStore.getState().close()

      const state = useQuickAssistantStore.getState()
      expect(state.initialPrompt).toBe(null)
    })
  })

  describe('project selection', () => {
    it('starts with no project selected', () => {
      const state = useQuickAssistantStore.getState()
      expect(state.selectedProjectId).toBe(null)
    })

    it('sets selected project ID', () => {
      const store = useQuickAssistantStore.getState()
      store.setSelectedProjectId('project-123')

      expect(useQuickAssistantStore.getState().selectedProjectId).toBe('project-123')
    })

    it('clears selected project when set to null', () => {
      useQuickAssistantStore.setState({ selectedProjectId: 'project-123' })
      const store = useQuickAssistantStore.getState()
      store.setSelectedProjectId(null)

      expect(useQuickAssistantStore.getState().selectedProjectId).toBe(null)
    })

    it('can switch between projects', () => {
      const store = useQuickAssistantStore.getState()

      store.setSelectedProjectId('project-1')
      expect(useQuickAssistantStore.getState().selectedProjectId).toBe('project-1')

      store.setSelectedProjectId('project-2')
      expect(useQuickAssistantStore.getState().selectedProjectId).toBe('project-2')
    })
  })

  describe('panel width', () => {
    it('has default width of 420px', () => {
      const state = useQuickAssistantStore.getState()
      expect(state.panelWidth).toBe(420)
    })

    it('sets panel width within bounds', () => {
      const store = useQuickAssistantStore.getState()
      store.setPanelWidth(500)

      expect(useQuickAssistantStore.getState().panelWidth).toBe(500)
    })

    it('clamps width to minimum 320px', () => {
      const store = useQuickAssistantStore.getState()
      store.setPanelWidth(200)

      expect(useQuickAssistantStore.getState().panelWidth).toBe(320)
    })

    it('clamps width to maximum 800px', () => {
      const store = useQuickAssistantStore.getState()
      store.setPanelWidth(1000)

      expect(useQuickAssistantStore.getState().panelWidth).toBe(800)
    })

    it('allows exact boundary values', () => {
      const store = useQuickAssistantStore.getState()

      store.setPanelWidth(320)
      expect(useQuickAssistantStore.getState().panelWidth).toBe(320)

      store.setPanelWidth(800)
      expect(useQuickAssistantStore.getState().panelWidth).toBe(800)
    })
  })

  describe('reference file path', () => {
    it('starts with no reference file', () => {
      const state = useQuickAssistantStore.getState()
      expect(state.referenceFilePath).toBe(null)
    })

    it('sets reference file path', () => {
      const store = useQuickAssistantStore.getState()
      store.setReferenceFilePath('/rantflow/tasks/task-001.mdx')

      expect(useQuickAssistantStore.getState().referenceFilePath).toBe('/rantflow/tasks/task-001.mdx')
    })

    it('clears reference file path', () => {
      useQuickAssistantStore.setState({ referenceFilePath: '/some/path.md' })
      const store = useQuickAssistantStore.getState()
      store.clearReferenceFilePath()

      expect(useQuickAssistantStore.getState().referenceFilePath).toBe(null)
    })
  })

  describe('initial prompt', () => {
    it('starts with no initial prompt', () => {
      const state = useQuickAssistantStore.getState()
      expect(state.initialPrompt).toBe(null)
    })

    it('sets initial prompt', () => {
      const store = useQuickAssistantStore.getState()
      store.setInitialPrompt('Help me implement this feature')

      expect(useQuickAssistantStore.getState().initialPrompt).toBe('Help me implement this feature')
    })

    it('clears initial prompt', () => {
      useQuickAssistantStore.setState({ initialPrompt: 'Some prompt' })
      const store = useQuickAssistantStore.getState()
      store.clearInitialPrompt()

      expect(useQuickAssistantStore.getState().initialPrompt).toBe(null)
    })
  })

  describe('combined operations', () => {
    it('sets up panel for task creation flow', () => {
      const store = useQuickAssistantStore.getState()

      // Simulate opening panel with reference file and prompt
      store.setSelectedProjectId('project-1')
      store.setReferenceFilePath('/rantflow/tasks/new-task.mdx')
      store.setInitialPrompt('Create a new auth module')
      store.open()

      const state = useQuickAssistantStore.getState()
      expect(state.isOpen).toBe(true)
      expect(state.selectedProjectId).toBe('project-1')
      expect(state.referenceFilePath).toBe('/rantflow/tasks/new-task.mdx')
      expect(state.initialPrompt).toBe('Create a new auth module')
    })

    it('resets transient state when closing but preserves project', () => {
      useQuickAssistantStore.setState({
        isOpen: true,
        selectedProjectId: 'project-1',
        panelWidth: 600,
        referenceFilePath: '/some/file.md',
        initialPrompt: 'Some prompt'
      })

      useQuickAssistantStore.getState().close()

      const state = useQuickAssistantStore.getState()
      expect(state.isOpen).toBe(false)
      expect(state.selectedProjectId).toBe('project-1') // Preserved
      expect(state.panelWidth).toBe(600) // Preserved
      expect(state.referenceFilePath).toBe(null) // Cleared
      expect(state.initialPrompt).toBe(null) // Cleared
    })
  })
})
