import { os } from '@orpc/server'
import { z } from 'zod'

import { getErrorMessage } from '@shared/utils/errorLike'

import { addDocsSubscriber, removeDocsSubscriber } from '../../services/docsWatcher'
import { getActiveWebContents, withVaultContext } from '../context'

export const docsRouter = os.router({
  subscribe: os
    .input(z.object({ vaultId: z.string().optional() }))
    .output(z.object({ ok: z.boolean(), error: z.string().optional() }))
    .handler(
      withVaultContext('docs.subscribe', async (input) => {
        try {
          // Attach to the renderer that owns the MessagePort connection (focused window)
          const wc = getActiveWebContents()
          if (!wc) return { ok: false, error: 'No active window' }
          await addDocsSubscriber(input.vaultId!, wc)
          return { ok: true }
        } catch (err: unknown) {
          const msg = getErrorMessage(err) || 'subscribe failed'
          return { ok: false, error: msg }
        }
      })
    ),
  unsubscribe: os
    .input(z.object({ vaultId: z.string().optional() }))
    .output(z.void())
    .handler(
      withVaultContext('docs.unsubscribe', async (input) => {
        try {
          const wc = getActiveWebContents()
          if (wc) removeDocsSubscriber(input.vaultId!, wc.id)
        } catch {
          // ignore
        }
      })
    )
})
