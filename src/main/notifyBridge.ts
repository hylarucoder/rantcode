import type { MessagePortMain } from 'electron'

import type { NotifyMessage, NotifyPayloadMap, NotifyTopic } from '@shared/notify'
import type { MessagePortMainWithStart } from '@shared/types/electron'
import { isErrorLike } from '@shared/utils/errorLike'

import { loggerService } from './services/loggerService'

const ports = new Map<number, MessagePortMain>()
const log = loggerService.child('notify')

export function registerNotifyPort(contentsId: number, port: MessagePortMain): void {
  ;(port as MessagePortMainWithStart).start?.()
  ports.set(contentsId, port)
  log.info('notify-port-registered', { contentsId })
}

export function unregisterNotifyPort(contentsId: number): void {
  const port = ports.get(contentsId)
  port?.close?.()
  ports.delete(contentsId)
  log.info('notify-port-unregistered', { contentsId })
}

/**
 * Type-safe notification sender for all topics.
 * Posts a message to the registered port for the given contentsId.
 */
export function notify<T extends NotifyTopic>(
  topic: T,
  contentsId: number,
  payload: NotifyPayloadMap[T]
): void {
  const port = ports.get(contentsId)
  if (!port) {
    log.debug('notify-skipped-no-port', { topic, contentsId })
    return
  }

  try {
    const message: NotifyMessage<T> = { topic, payload }
    port.postMessage(message)
  } catch (err: unknown) {
    log.error('notify-send-failed', {
      topic,
      contentsId,
      errorMessage: isErrorLike(err) ? err.message : undefined,
      stack: err instanceof Error ? err.stack : undefined
    })
  }
}
