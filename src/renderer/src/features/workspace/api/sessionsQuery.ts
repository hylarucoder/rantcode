import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { Session, Message } from '../types'
import { orpc } from '@/lib/orpcQuery'
import type { SessionsNamespace } from '@shared/orpc/client-types'

// Query Keys
export const sessionKeys = {
  all: (vaultId: string) => ['sessions', vaultId] as const,
  detail: (vaultId: string, sessionId: string) => ['sessions', vaultId, sessionId] as const
}

/**
 * Get sessions API with type safety
 */
function getSessionsApi(): SessionsNamespace | null {
  const sessions = (orpc as { sessions?: SessionsNamespace }).sessions
  return sessions ?? null
}

/**
 * Fetcher for sessions list
 */
async function fetchSessions(vaultId: string): Promise<Session[]> {
  const api = getSessionsApi()
  if (!api) return []
  return api.list.call({ vaultId })
}

/**
 * Query hook for fetching sessions list
 * Source of Truth for session data
 */
export function useSessionsQuery(vaultId: string | null) {
  return useQuery({
    queryKey: sessionKeys.all(vaultId ?? ''),
    queryFn: () => fetchSessions(vaultId!),
    enabled: !!vaultId,
    staleTime: 30_000 // 30s fresh
  })
}

/**
 * Mutation hook for creating a new session
 */
export function useCreateSessionMutation(vaultId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: { title: string; messages?: Message[] }) => {
      const api = getSessionsApi()
      if (!api) throw new Error('Sessions API unavailable')

      const session = await api.create.call({ vaultId, title: input.title })
      if (input.messages?.length) {
        await api.appendMessages.call({
          vaultId,
          sessionId: session.id,
          messages: input.messages
        })
      }
      return { ...session, messages: input.messages ?? [] } as Session
    },
    onSuccess: (newSession) => {
      queryClient.setQueryData<Session[]>(sessionKeys.all(vaultId), (old) => [
        ...(old ?? []),
        newSession
      ])
    }
  })
}

/**
 * Mutation hook for deleting a session
 * Uses optimistic update with rollback
 */
export function useDeleteSessionMutation(vaultId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (sessionId: string) => {
      const api = getSessionsApi()
      if (!api) throw new Error('Sessions API unavailable')
      await api.delete.call({ vaultId, sessionId })
    },
    onMutate: async (sessionId) => {
      await queryClient.cancelQueries({ queryKey: sessionKeys.all(vaultId) })
      const previous = queryClient.getQueryData<Session[]>(sessionKeys.all(vaultId))
      queryClient.setQueryData<Session[]>(sessionKeys.all(vaultId), (old) =>
        old?.filter((s) => s.id !== sessionId)
      )
      return { previous }
    },
    onError: (_, __, context) => {
      if (context?.previous) {
        queryClient.setQueryData(sessionKeys.all(vaultId), context.previous)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: sessionKeys.all(vaultId) })
    }
  })
}

/**
 * Mutation hook for updating session metadata (title, archived)
 * Uses optimistic update with rollback
 */
export function useUpdateSessionMutation(vaultId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: { sessionId: string; title?: string; archived?: boolean }) => {
      const api = getSessionsApi()
      if (!api) throw new Error('Sessions API unavailable')
      await api.update.call({ vaultId, ...input })
    },
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: sessionKeys.all(vaultId) })
      const previous = queryClient.getQueryData<Session[]>(sessionKeys.all(vaultId))
      queryClient.setQueryData<Session[]>(sessionKeys.all(vaultId), (old) =>
        old?.map((s) => (s.id === input.sessionId ? { ...s, ...input } : s))
      )
      return { previous }
    },
    onError: (_, __, context) => {
      if (context?.previous) {
        queryClient.setQueryData(sessionKeys.all(vaultId), context.previous)
      }
    }
  })
}

/**
 * Mutation hook for appending messages to a session
 * Uses optimistic update with rollback
 */
export function useAppendMessagesMutation(vaultId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: { sessionId: string; messages: Message[] }) => {
      const api = getSessionsApi()
      if (!api) throw new Error('Sessions API unavailable')
      await api.appendMessages.call({ vaultId, ...input })
    },
    onMutate: async ({ sessionId, messages }) => {
      await queryClient.cancelQueries({ queryKey: sessionKeys.all(vaultId) })
      const previous = queryClient.getQueryData<Session[]>(sessionKeys.all(vaultId))
      queryClient.setQueryData<Session[]>(sessionKeys.all(vaultId), (old) =>
        old?.map((s) =>
          s.id === sessionId ? { ...s, messages: [...s.messages, ...messages] } : s
        )
      )
      return { previous }
    },
    onError: (_, __, context) => {
      if (context?.previous) {
        queryClient.setQueryData(sessionKeys.all(vaultId), context.previous)
      }
    }
  })
}

/**
 * Mutation hook for syncing a single message to backend
 * Used after runner completion
 */
export function useSyncMessageMutation(vaultId: string) {
  return useMutation({
    mutationFn: async (input: { sessionId: string; messageId: string; patch: Partial<Message> }) => {
      const api = getSessionsApi()
      if (!api) throw new Error('Sessions API unavailable')
      await api.updateMessage.call({
        vaultId,
        sessionId: input.sessionId,
        messageId: input.messageId,
        patch: input.patch
      })
    }
  })
}
