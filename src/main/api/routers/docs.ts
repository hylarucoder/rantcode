import { os } from '@orpc/server'
import { z } from 'zod'

import { getErrorMessage } from '@shared/utils/errorLike'

import { addDocsSubscriber, removeDocsSubscriber } from '../../services/docsWatcher'
import { getActiveWebContents, withErrorHandler } from '../context'

export const docsRouter = os.router({
  subscribe: os
    .input(z.object({}))
    .output(z.object({ ok: z.boolean(), error: z.string().optional() }))
    .handler(
      withErrorHandler('docs.subscribe', async () => {
        try {
          // Attach to the renderer that owns the MessagePort connection (focused window)
          const wc = getActiveWebContents()
          if (!wc) return { ok: false, error: 'No active window' }
          await addDocsSubscriber(wc)
          return { ok: true }
        } catch (err: unknown) {
          const msg = getErrorMessage(err) || 'subscribe failed'
          return { ok: false, error: msg }
        }
      })
    ),
  unsubscribe: os
    .input(z.object({}))
    .output(z.void())
    .handler(
      withErrorHandler('docs.unsubscribe', async () => {
        try {
          const wc = getActiveWebContents()
          if (wc) removeDocsSubscriber(wc.id)
        } catch {
          // ignore
        }
      })
    )
})
