import type { TaskStatus, TaskPriority, Task } from '@shared/schemas/task'
import { isFsTreeNode } from '@shared/orpc/schemas'
import { createEmptyByStatus } from '@/features/workspace/types'

/**
 * Promise 超时包装器
 */
export function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`timeout after ${ms}ms: ${label}`))
    }, ms)

    promise.then(
      (v) => {
        clearTimeout(timer)
        resolve(v)
      },
      (err) => {
        clearTimeout(timer)
        reject(err)
      }
    )
  })
}

/** All valid task status values */
export const TASK_STATUSES: readonly TaskStatus[] = [
  'backlog',
  'todo',
  'doing',
  'in-review',
  'done',
  'canceled'
] as const

/**
 * 创建空的状态分组对象
 */
export function createEmptyTasksByStatus(): Record<TaskStatus, Task[]> {
  return createEmptyByStatus<TaskStatus, Task>(TASK_STATUSES)
}

/**
 * 类型守卫：检查是否为有效的 TaskStatus
 */
export function isTaskStatus(v: unknown): v is TaskStatus {
  return (
    v === 'backlog' ||
    v === 'todo' ||
    v === 'doing' ||
    v === 'in-review' ||
    v === 'done' ||
    v === 'canceled'
  )
}

/**
 * 类型守卫：检查是否为有效的 TaskPriority
 */
export function isTaskPriority(value: unknown): value is TaskPriority {
  return value === 'P0' || value === 'P1' || value === 'P2'
}

// Re-export for backward compatibility
export { isFsTreeNode }
