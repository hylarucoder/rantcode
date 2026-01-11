import { useState, useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { sessionKeys } from '@/features/workspace/api/sessionsQuery'
import { useVaults } from '@/app/providers'
import type { Message, Session } from '@/features/workspace/types'

export interface RunningTask {
  vaultId: string
  sessionId: string
  sessionTitle: string
  message: Message
  /** 运行时长（毫秒） */
  duration: number
}

/**
 * 从 sessions 中提取运行中的任务
 */
function extractRunningTasksFromSessions(
  vaultId: string,
  sessions: Session[]
): RunningTask[] {
  const now = Date.now()
  const tasks: RunningTask[] = []

  for (const session of sessions) {
    for (const message of session.messages) {
      if (message.status === 'running') {
        tasks.push({
          vaultId,
          sessionId: session.id,
          sessionTitle: session.title,
          message,
          duration: message.startedAt ? now - message.startedAt : 0
        })
      }
    }
  }

  return tasks
}

/**
 * 获取所有正在运行的任务（跨所有笔记库）
 * 用于状态栏显示运行中的任务列表
 * 
 * Uses TanStack Query cache as the source of truth
 */
export function useRunningTasks(): RunningTask[] {
  const queryClient = useQueryClient()
  const { vaults } = useVaults()
  const [tasks, setTasks] = useState<RunningTask[]>([])

  useEffect(() => {
    // Scan all vault caches for running tasks
    const scanAllVaults = () => {
      const allTasks: RunningTask[] = []
      
      for (const vault of vaults) {
        const sessions = queryClient.getQueryData<Session[]>(sessionKeys.all(vault.id))
        if (sessions) {
          const vaultTasks = extractRunningTasksFromSessions(vault.id, sessions)
          allTasks.push(...vaultTasks)
        }
      }

      // Sort by start time (newest first)
      allTasks.sort((a, b) => {
        const aTime = a.message.startedAt ?? 0
        const bTime = b.message.startedAt ?? 0
        return bTime - aTime
      })

      setTasks(allTasks)
    }

    // Initial scan
    scanAllVaults()

    // Subscribe to query cache changes for all vaults
    const unsubscribes = vaults.map((vault) => {
      return queryClient.getQueryCache().subscribe((event) => {
        // Only react to relevant query updates
        if (
          event.type === 'updated' &&
          event.query.queryKey[0] === 'sessions' &&
          event.query.queryKey[1] === vault.id
        ) {
          scanAllVaults()
        }
      })
    })

    return () => {
      unsubscribes.forEach((unsub) => unsub())
    }
  }, [queryClient, vaults])

  return tasks
}
