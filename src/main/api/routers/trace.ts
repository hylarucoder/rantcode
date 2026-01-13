import { os } from '@orpc/server'
import { z } from 'zod'

import { FsService } from '../../services/fs'
import { withVaultContext } from '../context'

const fsSvc = new FsService()

export const traceRouter = os.router({
  readParsed: os
    .input(
      z.object({ path: z.string(), base: z.string().optional(), vaultId: z.string().optional() })
    )
    .output(z.array(z.any()))
    .handler(
      withVaultContext('trace.readParsed', async (input) => {
        const { parseAgentTrace } = await import('../../lib/logParsers')
        const file = await fsSvc.read({
          path: input.path,
          base: input.base as 'vaultRoot' | '.rantnote' | '' | undefined,
          vaultId: input.vaultId
        })
        return parseAgentTrace(file.content || '')
      })
    )
})
