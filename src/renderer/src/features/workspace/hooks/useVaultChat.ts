import { useCallback, useEffect, useRef } from 'react'
import type { Message, Session } from '@/features/workspace/types'
import type { SessionsNamespace } from '@shared/orpc/client-types'
import type { RunnerEvent } from '@shared/types/webui'
import { useVaultChatStore, getSessionsApi, EMPTY_SESSIONS } from '../state/chatStore'
import { useActiveVaultIdOptional } from '@/app/hooks/useActiveVault'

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

/**
 * Vault chat hook with auto vaultId from Context
 * Supports vaultIdOverride for special cases like Quick Assistant
 */
export function useVaultChat(vaultIdOverride?: string) {
  const activeVaultId = useActiveVaultIdOptional()
  const vaultId = vaultIdOverride ?? activeVaultId
  if (!vaultId) {
    throw new Error('useVaultChat requires vaultId via parameter or VaultProvider')
  }
  // 使用 subscribeWithSelector 的选择性订阅能力
  const sessions = useVaultChatStore((s) => s.projects[vaultId]?.sessions ?? EMPTY_SESSIONS)
  // 额外订阅 version，用于驱动日志等流式更新的刷新；无需显式使用其值
  const _version = useVaultChatStore((s) => s.projects[vaultId]?.version ?? 0)
  void _version
  const activeSessionId = useVaultChatStore((s) => s.projects[vaultId]?.activeSessionId ?? null)
  // 是否已从后端加载完成
  const loaded = useVaultChatStore((s) => s.projects[vaultId]?.loaded ?? false)
  const ensure = useVaultChatStore((s) => s.ensure)
  const loadFromBackend = useVaultChatStore((s) => s.loadFromBackend)
  const setSessions = useVaultChatStore((s) => s.setSessions)
  const setActiveSessionId = useVaultChatStore((s) => s.setActiveSessionId)
  const addSessionStore = useVaultChatStore((s) => s.addSession)
  const removeSessionStore = useVaultChatStore((s) => s.removeSession)
  const updateSessionTitleStore = useVaultChatStore((s) => s.updateSessionTitle)
  const archiveSessionStore = useVaultChatStore((s) => s.archiveSession)
  const appendMessagesStore = useVaultChatStore((s) => s.appendMessages)
  const applyRunnerEvent = useVaultChatStore((s) => s.applyRunnerEvent)
  const applyRunnerEventsBatch = useVaultChatStore((s) => s.applyRunnerEventsBatch)
  const syncToBackend = useVaultChatStore((s) => s.syncToBackend)
  const syncMessageToBackendStore = useVaultChatStore((s) => s.syncMessageToBackend)

  // 首次加载：从后端读取 sessions
  const loadedRef = useRef(false)
  useEffect(() => {
    ensure(vaultId)
    if (!loadedRef.current) {
      loadedRef.current = true
      void loadFromBackend(vaultId)
    }
  }, [vaultId, ensure, loadFromBackend])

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
        await api.appendMessages.call({ vaultId, sessionId, messages })
      } catch (msgErr) {
        console.error('[sessions] Failed to append initial messages:', msgErr)
        // 即使消息同步失败，本地已有消息
      }
    },
    [vaultId]
  )

  // 在后端创建 session
  const createBackendSession = useCallback(
    async (
      api: SessionsNamespace,
      sessionInput: Omit<Session, 'id'> & { id?: string }
    ): Promise<Session> => {
      const backendSession = await api.create.call({ vaultId, title: sessionInput.title })
      await syncInitialMessages(api, backendSession.id, sessionInput.messages || [])
      return { ...backendSession, messages: sessionInput.messages || [] }
    },
    [vaultId, syncInitialMessages]
  )

  // 创建 session 并同步到后端
  const addSession = useCallback(
    async (sessionInput: Omit<Session, 'id'> & { id?: string }) => {
      const api = getSessionsApi() as SessionsNamespace | null
      if (api) {
        try {
          const backendSession = await createBackendSession(api, sessionInput)
          addSessionStore(vaultId, backendSession)
          return backendSession
        } catch (err) {
          console.error('[sessions] Failed to create session in backend:', err)
          const localSession = createLocalSession(sessionInput)
          addSessionStore(vaultId, localSession)
          return localSession
        }
      }
      const localSession = createLocalSession(sessionInput)
      addSessionStore(vaultId, localSession)
      return localSession
    },
    [vaultId, addSessionStore, createBackendSession, createLocalSession]
  )

  // 删除 session 并同步到后端
  const removeSession = useCallback(
    async (sessionId: string) => {
      removeSessionStore(vaultId, sessionId)
      const api = getSessionsApi() as SessionsNamespace | null
      if (api) {
        await syncToBackendWithRetry(
          () => api.delete.call({ vaultId, sessionId }),
          '[sessions] Failed to delete session in backend:'
        )
      }
    },
    [vaultId, removeSessionStore]
  )

  // 更新 session 标题并同步到后端
  const updateSessionTitle = useCallback(
    async (sessionId: string, title: string) => {
      updateSessionTitleStore(vaultId, sessionId, title)
      const api = getSessionsApi() as SessionsNamespace | null
      if (api) {
        await syncToBackendWithRetry(
          () => api.update.call({ vaultId, sessionId, title }),
          '[sessions] Failed to update session title in backend:'
        )
      }
    },
    [vaultId, updateSessionTitleStore]
  )

  // 归档/取消归档 session 并同步到后端
  const archiveSession = useCallback(
    async (sessionId: string, archived: boolean) => {
      archiveSessionStore(vaultId, sessionId, archived)
      const api = getSessionsApi() as SessionsNamespace | null
      if (api) {
        await syncToBackendWithRetry(
          () => api.update.call({ vaultId, sessionId, archived }),
          '[sessions] Failed to archive session in backend:'
        )
      }
    },
    [vaultId, archiveSessionStore]
  )

  // 添加消息并同步到后端
  const appendMessages = useCallback(
    async (sessionId: string, messages: Message[]) => {
      appendMessagesStore(vaultId, sessionId, messages)
      // 异步同步到后端
      const api = getSessionsApi() as SessionsNamespace | null
      if (api) {
        try {
          await api.appendMessages.call({ vaultId, sessionId, messages })
        } catch (err) {
          console.error('[sessions] Failed to append messages in backend:', err)
        }
      }
    },
    [vaultId, appendMessagesStore]
  )

  // 重新加载
  const reload = useCallback(() => {
    void loadFromBackend(vaultId)
  }, [vaultId, loadFromBackend])

  return {
    sessions,
    activeSessionId,
    loaded,
    ensure,
    reload,
    setSessions: (sessions: Session[]) => setSessions(vaultId, sessions),
    setActiveSessionId: (id: string) => setActiveSessionId(vaultId, id),
    addSession,
    removeSession,
    updateSessionTitle,
    archiveSession,
    appendMessages,
    applyRunnerEvent: (event: RunnerEvent) => applyRunnerEvent(vaultId, event),
    // 批量应用事件，减少渲染次数
    applyRunnerEventsBatch: (events: RunnerEvent[]) => applyRunnerEventsBatch(vaultId, events),
    // 手动同步到后端
    syncToBackend: (sessionId: string) => syncToBackend(vaultId, sessionId),
    // 同步单个消息到后端
    syncMessageToBackend: (sessionId: string, messageId: string, immediate?: boolean) =>
      syncMessageToBackendStore(vaultId, sessionId, messageId, immediate)
  }
}
