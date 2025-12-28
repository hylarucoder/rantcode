import type { ContractRouterClient } from '@orpc/contract'
import type { RantnoteContract } from '../../shared/orpc/contract'
import type { SubscribeNotifyFn, NotifyPayloadMap } from '../../shared/notify'
import { getErrorMessage } from '../../../shared/utils/errorLike'

export type DocsBridge = {
  subscribe(
    opts: { projectId?: string } | undefined,
    handler: (event: NotifyPayloadMap['docs']) => void
  ): () => void
}

export function createDocsBridge(
  client: ContractRouterClient<RantnoteContract>,
  subscribeNotify: SubscribeNotifyFn
): DocsBridge {
  return {
    subscribe(opts, handler) {
      const normalizedWorkspace = opts?.projectId?.trim()
      const projectId =
        normalizedWorkspace && normalizedWorkspace.length > 0 ? normalizedWorkspace : undefined

      const unNotify = subscribeNotify('docs', (payload) => {
        if (typeof projectId === 'string' && (payload.projectId ?? undefined) !== projectId) return
        handler(payload)
      })

      client.docs
        .subscribe({ projectId })
        .then((result) => {
          if (!result?.ok) {
            const message = result?.error ?? 'Unknown error'
            handler({ projectId, kind: 'error', message })

            console.error('Failed to subscribe to docs watcher', message)
          }
        })
        .catch((error: unknown) => {
          const message = getErrorMessage(error)
          handler({ projectId, kind: 'error', message })

          console.error('Failed to subscribe to docs watcher', error)
        })

      return () => {
        unNotify()
        client.docs.unsubscribe({ projectId }).catch((err: unknown) => {
          console.warn('Failed to unsubscribe from docs watcher:', getErrorMessage(err))
        })
      }
    }
  }
}
