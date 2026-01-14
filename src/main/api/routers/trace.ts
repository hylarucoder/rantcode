import { os } from '@orpc/server'
import { z } from 'zod'

import { FsService } from '../../services/fs'
import { parseAgentTrace } from '../../lib/logParsers'
import { withInputErrorHandler } from '../context'

const fsSvc = new FsService()

export const traceRouter = os.router({
  readParsed: os
    .input(z.object({ path: z.string(), base: z.string().optional() }))
    .output(z.array(z.any()))
    .handler(
      withInputErrorHandler('trace.readParsed', async (input) => {
        const file = await fsSvc.read({
          path: input.path,
          base: input.base as 'vaultRoot' | '.rantnote' | '' | undefined
        })
        return parseAgentTrace(file.content || '')
      })
    )
})
