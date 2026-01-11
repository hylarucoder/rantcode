// Centralized Zustand Stores
// All state management stores should be placed in this directory

// App-level stores
export * from './appStore'
export * from './vaultStore'

// Feature stores
export * from './assistantStore'
export * from './chatUIStore'
export * from './docsStore'
export * from './runnerLogStore'
export * from './runnerTraceStore'
export * from './sessionTaskStore'

// Kanban store (explicit exports to avoid name conflicts)
export {
  useProjectKanbanStore,
  defaultKanbanProjectState,
  EMPTY_TASKS,
  selectProjectTasks,
  selectProjectLoading,
  selectProjectActiveId,
  type KanbanProjectState,
  type KanbanStoreState
} from './kanbanStore'

// Topic pool store (explicit exports with aliased selectors to avoid conflicts)
export {
  useTopicPoolStore,
  defaultTopicPoolProjectState,
  EMPTY_TOPICS,
  selectProjectTopics,
  selectProjectLoading as selectTopicPoolLoading,
  selectProjectActiveId as selectTopicPoolActiveId,
  type TopicPoolProjectState,
  type TopicPoolStoreState
} from './topicPoolStore'

export * from './uiStore'
export * from './usePromptsStore'

// Base utilities
export * from './baseVaultStore'
export * from './createKanbanStore'
