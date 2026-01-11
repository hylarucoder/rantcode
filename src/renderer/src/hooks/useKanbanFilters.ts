import { useState } from 'react'
import type { Task, TaskStatus, TaskPriority } from '@shared/schemas/task'
import { createEmptyTasksByStatus, isTaskStatus } from '@/features/vault-kanban/utils/kanbanHelpers'

export interface KanbanFiltersState {
  searchQuery: string
  priorityFilter: TaskPriority | 'all'
  ownerFilter: string | undefined
}

export interface UseKanbanFiltersReturn extends KanbanFiltersState {
  setSearchQuery: (query: string) => void
  setPriorityFilter: (filter: TaskPriority | 'all') => void
  setOwnerFilter: (owner: string | undefined) => void
  clearFilters: () => void
  hasActiveFilters: boolean
  filteredTasks: Task[]
  filteredTasksByStatus: Record<TaskStatus, Task[]>
}

/**
 * 管理看板筛选和搜索状态
 */
export function useKanbanFilters(tasks: Task[]): UseKanbanFiltersReturn {
  const [searchQuery, setSearchQuery] = useState('')
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | 'all'>('all')
  const [ownerFilter, setOwnerFilter] = useState<string | undefined>(undefined)

  const hasActiveFilters = searchQuery !== '' || priorityFilter !== 'all' || ownerFilter !== undefined

  const clearFilters = () => {
    setSearchQuery('')
    setPriorityFilter('all')
    setOwnerFilter(undefined)
  }

  // 筛选后的任务 (React Compiler 自动 memoize)
  const filteredTasks = tasks.filter((task) => {
    // 搜索筛选
    if (searchQuery && !task.title.toLowerCase().includes(searchQuery.toLowerCase())) {
      return false
    }
    // 优先级筛选
    if (priorityFilter !== 'all' && task.priority !== priorityFilter) {
      return false
    }
    // 负责人筛选
    if (ownerFilter !== undefined && task.owner !== ownerFilter) {
      return false
    }
    return true
  })

  // 筛选后按状态分组 (React Compiler 自动 memoize)
  const filteredTasksByStatus = (() => {
    const acc = createEmptyTasksByStatus()
    for (const t of filteredTasks) {
      if (isTaskStatus(t.status)) {
        acc[t.status].push(t)
      }
    }
    return acc
  })()

  return {
    searchQuery,
    priorityFilter,
    ownerFilter,
    setSearchQuery,
    setPriorityFilter,
    setOwnerFilter,
    clearFilters,
    hasActiveFilters,
    filteredTasks,
    filteredTasksByStatus
  }
}
