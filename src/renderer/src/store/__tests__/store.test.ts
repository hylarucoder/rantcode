import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { useUIStore } from '../uiStore'

const PROJECT_ID = 'project-test'

beforeEach(() => {
  useUIStore.setState({ projects: {} })
})

afterEach(() => {
  useUIStore.setState({ projects: {} })
})

describe('useUIStore', () => {
  it('updates UI preferences independently', () => {
    const uiStore = useUIStore.getState()
    uiStore.ensure(PROJECT_ID)
    uiStore.setSelectedDocPath(PROJECT_ID, 'docs/readme.mdx')
    uiStore.setRightTab(PROJECT_ID, 'trace')
    uiStore.setPreviewTocOpen(PROJECT_ID, true)

    const project = useUIStore.getState().projects[PROJECT_ID]
    expect(project?.selectedDocPath).toBe('docs/readme.mdx')
    expect(project?.rightTab).toBe('trace')
    expect(project?.previewTocOpen).toBe(true)
  })
})
