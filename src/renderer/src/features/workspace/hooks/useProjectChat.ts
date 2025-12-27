import { useCallback, useEffect, useRef } from 'react'
import type { Message, Session } from '@/features/workspace/types'
import type { SessionsNamespace } from '@shared/orpc/client-types'
import type { RunnerEvent } from '@shared/types/webui'
import { useProjectChatStore, getSessionsApi, EMPTY_SESSIONS } from '../state/chatStore'

/** Helper to sync session operations to backend with error handling */
async function syncToBackendWithRetry<T>(
  apiCall: () => Promise<T>,
  errorMessage: string
): Promise<void> {
  try {
    await apiCall()
  } catch (err) {
    console.error(errorMessage, err)
  }
}

export function useProjectChat(projectId: string) {
  // 使用 subscribeWithSelector 的选择性订阅能力
  const sessions = useProjectChatStore((s) => s.projects[projectId]?.sessions ?? EMPTY_SESSIONS)
  // 额外订阅 version，用于驱动日志等流式更新的刷新；无需显式使用其值
  const _version = useProjectChatStore((s) => s.projects[projectId]?.version ?? 0)
  void _version
  const activeSessionId = useProjectChatStore((s) => s.projects[projectId]?.activeSessionId ?? null)
  // 是否已从后端加载完成
  const loaded = useProjectChatStore((s) => s.projects[projectId]?.loaded ?? false)
  const ensure = useProjectChatStore((s) => s.ensure)
  const loadFromBackend = useProjectChatStore((s) => s.loadFromBackend)
  const setSessions = useProjectChatStore((s) => s.setSessions)
  const setActiveSessionId = useProjectChatStore((s) => s.setActiveSessionId)
  const addSessionStore = useProjectChatStore((s) => s.addSession)
  const removeSessionStore = useProjectChatStore((s) => s.removeSession)
  const updateSessionTitleStore = useProjectChatStore((s) => s.updateSessionTitle)
  const archiveSessionStore = useProjectChatStore((s) => s.archiveSession)
  const appendMessagesStore = useProjectChatStore((s) => s.appendMessages)
  const applyRunnerEvent = useProjectChatStore((s) => s.applyRunnerEvent)
  const applyRunnerEventsBatch = useProjectChatStore((s) => s.applyRunnerEventsBatch)
  const syncToBackend = useProjectChatStore((s) => s.syncToBackend)
  const syncMessageToBackendStore = useProjectChatStore((s) => s.syncMessageToBackend)

  // 首次加载：从后端读取 sessions
  const loadedRef = useRef(false)
  useEffect(() => {
    ensure(projectId)
    if (!loadedRef.current) {
      loadedRef.current = true
      void loadFromBackend(projectId)
    }
  }, [projectId, ensure, loadFromBackend])

  // 创建本地 session 对象
  const createLocalSession = useCallback(
    (sessionInput: Omit<Session, 'id'> & { id?: string }): Session => ({
      id: sessionInput.id || crypto.randomUUID(),
      title: sessionInput.title,
      messages: sessionInput.messages || []
    }),
    []
  )

  // 同步初始消息到后端
  const syncInitialMessages = useCallback(
    async (api: SessionsNamespace, sessionId: string, messages: Message[]): Promise<void> => {
      if (messages.length === 0) return
      try {
        await api.appendMessages.call({ projectId, sessionId, messages })
      } catch (msgErr) {
        console.error('[sessions] Failed to append initial messages:', msgErr)
        // 即使消息同步失败，本地已有消息
      }
    },
    [projectId]
  )

  // 在后端创建 session
  const createBackendSession = useCallback(
    async (api: SessionsNamespace, sessionInput: Omit<Session, 'id'> & { id?: string }): Promise<Session> => {
      const backendSession = await api.create.call({ projectId, title: sessionInput.title })
      await syncInitialMessages(api, backendSession.id, sessionInput.messages || [])
      return { ...backendSession, messages: sessionInput.messages || [] }
    },
    [projectId, syncInitialMessages]
  )

  // 创建 session 并同步到后端
  const addSession = useCallback(
    async (sessionInput: Omit<Session, 'id'> & { id?: string }) => {
      const api = getSessionsApi() as SessionsNamespace | null
      if (api) {
        try {
          const backendSession = await createBackendSession(api, sessionInput)
          addSessionStore(projectId, backendSession)
          return backendSession
        } catch (err) {
          console.error('[sessions] Failed to create session in backend:', err)
          const localSession = createLocalSession(sessionInput)
          addSessionStore(projectId, localSession)
          return localSession
        }
      }
      const localSession = createLocalSession(sessionInput)
      addSessionStore(projectId, localSession)
      return localSession
    },
    [projectId, addSessionStore, createBackendSession, createLocalSession]
  )

  // 删除 session 并同步到后端
  const removeSession = useCallback(
    async (sessionId: string) => {
      removeSessionStore(projectId, sessionId)
      const api = getSessionsApi() as SessionsNamespace | null
      if (api) {
        await syncToBackendWithRetry(
          () => api.delete.call({ projectId, sessionId }),
          '[sessions] Failed to delete session in backend:'
        )
      }
    },
    [projectId, removeSessionStore]
  )

  // 更新 session 标题并同步到后端
  const updateSessionTitle = useCallback(
    async (sessionId: string, title: string) => {
      updateSessionTitleStore(projectId, sessionId, title)
      const api = getSessionsApi() as SessionsNamespace | null
      if (api) {
        await syncToBackendWithRetry(
          () => api.update.call({ projectId, sessionId, title }),
          '[sessions] Failed to update session title in backend:'
        )
      }
    },
    [projectId, updateSessionTitleStore]
  )

  // 归档/取消归档 session 并同步到后端
  const archiveSession = useCallback(
    async (sessionId: string, archived: boolean) => {
      archiveSessionStore(projectId, sessionId, archived)
      const api = getSessionsApi() as SessionsNamespace | null
      if (api) {
        await syncToBackendWithRetry(
          () => api.update.call({ projectId, sessionId, archived }),
          '[sessions] Failed to archive session in backend:'
        )
      }
    },
    [projectId, archiveSessionStore]
  )

  // 添加消息并同步到后端
  const appendMessages = useCallback(
    async (sessionId: string, messages: Message[]) => {
      appendMessagesStore(projectId, sessionId, messages)
      // 异步同步到后端
      const api = getSessionsApi() as SessionsNamespace | null
      if (api) {
        try {
          await api.appendMessages.call({ projectId, sessionId, messages })
        } catch (err) {
          console.error('[sessions] Failed to append messages in backend:', err)
        }
      }
    },
    [projectId, appendMessagesStore]
  )

  // 重新加载
  const reload = useCallback(() => {
    void loadFromBackend(projectId)
  }, [projectId, loadFromBackend])

  return {
    sessions,
    activeSessionId,
    loaded,
    ensure,
    reload,
    setSessions: (sessions: Session[]) => setSessions(projectId, sessions),
    setActiveSessionId: (id: string) => setActiveSessionId(projectId, id),
    addSession,
    removeSession,
    updateSessionTitle,
    archiveSession,
    appendMessages,
    applyRunnerEvent: (event: RunnerEvent) => applyRunnerEvent(projectId, event),
    // 批量应用事件，减少渲染次数
    applyRunnerEventsBatch: (events: RunnerEvent[]) => applyRunnerEventsBatch(projectId, events),
    // 手动同步到后端
    syncToBackend: (sessionId: string) => syncToBackend(projectId, sessionId),
    // 同步单个消息到后端
    syncMessageToBackend: (sessionId: string, messageId: string, immediate?: boolean) =>
      syncMessageToBackendStore(projectId, sessionId, messageId, immediate)
  }
}
