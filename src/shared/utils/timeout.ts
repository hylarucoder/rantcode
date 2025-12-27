/**
 * 统一的超时处理工具
 *
 * 用于消除各个 runner 中重复的超时逻辑
 */

/**
 * 带超时的 Promise 执行
 * @param promise - 要执行的 Promise
 * @param timeoutMs - 超时时间（毫秒）
 * @param timeoutValue - 超时时返回的值（默认为 undefined）
 * @returns Promise 结果或超时值
 */
export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutValue?: T
): Promise<T | undefined> {
  let timer: NodeJS.Timeout | null = null

  const timeoutPromise = new Promise<T>((resolve) => {
    timer = setTimeout(() => {
      if (timeoutValue !== undefined) {
        resolve(timeoutValue)
      } else {
        // 如果没有提供超时值，让原 Promise 继续执行
        // 只是为了清理定时器
      }
    }, timeoutMs)
  })

  try {
    const result = await Promise.race([promise, timeoutPromise])
    return result
  } finally {
    if (timer) {
      clearTimeout(timer)
    }
  }
}

/**
 * 带超时的进程执行
 * 用于执行可能挂起的子进程命令
 *
 * @param spawnFn - 生成子进程的函数
 * @param timeoutMs - 超时时间（毫秒）
 * @returns 进程输出的文本，超时返回 undefined
 */
export async function spawnWithTimeout(
  spawnFn: (resolve: (value: string | undefined) => void, reject: (err?: unknown) => void) => void,
  timeoutMs: number
): Promise<string | undefined> {
  return new Promise((resolve) => {
    let timer: NodeJS.Timeout | null = null
    let completed = false

    const cleanup = () => {
      if (timer) {
        clearTimeout(timer)
        timer = null
      }
      completed = true
    }

    timer = setTimeout(() => {
      if (!completed) {
        cleanup()
        resolve(undefined)
      }
    }, timeoutMs)

    spawnFn(
      (value) => {
        if (!completed) {
          cleanup()
          resolve(value)
        }
      },
      () => {
        if (!completed) {
          cleanup()
          resolve(undefined)
        }
      }
    )
  })
}

/**
 * 带超时的进程 kill 操作
 * @param killFn - 执行 kill 的函数
 * @param timeoutMs - 超时时间（毫秒）
 */
export async function killWithTimeout(
  killFn: () => void | Promise<void>,
  timeoutMs: number = 1500
): Promise<void> {
  let timer: NodeJS.Timeout | null = null

  const timeoutPromise = new Promise<void>((resolve) => {
    timer = setTimeout(() => {
      resolve()
    }, timeoutMs)
  })

  try {
    await Promise.race([Promise.resolve(killFn()), timeoutPromise])
  } finally {
    if (timer) {
      clearTimeout(timer)
    }
  }
}
