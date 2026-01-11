import type { TaskStatus, TaskPriority } from '@shared/schemas/task'
import type { FsTreeNode } from '@shared/orpc/schemas'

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

/**
 * 创建空的状态分组对象
 */
export function createEmptyTasksByStatus(): Record<TaskStatus, import('@shared/schemas/task').Task[]> {
  return {
    backlog: [],
    todo: [],
    doing: [],
    'in-review': [],
    done: [],
    canceled: []
  }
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

/**
 * 类型守卫：检查是否为 FsTreeNode
 */
export function isFsTreeNode(node: unknown): node is FsTreeNode {
  return (
    typeof node === 'object' &&
    node !== null &&
    'path' in node &&
    'name' in node &&
    'dir' in node
  )
}
