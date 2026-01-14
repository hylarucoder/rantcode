/**
 * Zustand Store Test Utilities
 *
 * 用于测试 Zustand store 的辅助函数
 */

import { act } from '@testing-library/react'

/**
 * 创建 store 测试包装器
 * 自动在每个测试后重置 store 状态
 */
export function createStoreTestHelper<T extends object>(
  useStore: { getState: () => T; setState: (state: Partial<T>) => void },
  initialState?: Partial<T>
) {
  const getState = () => useStore.getState()

  const setState = (state: Partial<T>) => {
    act(() => {
      useStore.setState(state)
    })
  }

  const reset = (state?: Partial<T>) => {
    act(() => {
      useStore.setState(state ?? (initialState as Partial<T>) ?? ({} as Partial<T>))
    })
  }

  return {
    getState,
    setState,
    reset,
    store: useStore
  }
}

/**
 * 等待 store 状态满足条件
 */
export async function waitForStoreState<T>(
  getState: () => T,
  predicate: (state: T) => boolean,
  timeout = 5000
): Promise<T> {
  const startTime = Date.now()

  return new Promise((resolve, reject) => {
    const check = () => {
      const state = getState()
      if (predicate(state)) {
        resolve(state)
        return
      }
      if (Date.now() - startTime > timeout) {
        reject(new Error(`Timeout waiting for store state after ${timeout}ms`))
        return
      }
      setTimeout(check, 10)
    }
    check()
  })
}

/**
 * 创建 store 状态快照，用于断言
 */
export function createStateSnapshot<T extends object>(state: T): T {
  const snapshot = JSON.parse(JSON.stringify(state)) as T
  return snapshot
}
