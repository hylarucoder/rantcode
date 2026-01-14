import { os } from '@orpc/server'

import {
  gitDiffInputSchema,
  gitDiffSchema,
  gitStatusInputSchema,
  gitStatusSchema
} from '@shared/orpc/schemas'

import { GitService } from '../../services/git'
import { withInputErrorHandler, withErrorHandler } from '../context'

const gitSvc = new GitService()

export const gitRouter = os.router({
  status: os
    .input(gitStatusInputSchema)
    .output(gitStatusSchema)
    .handler(withErrorHandler('git.status', () => gitSvc.status())),
  diff: os
    .input(gitDiffInputSchema)
    .output(gitDiffSchema)
    .handler(withInputErrorHandler('git.diff', (input) => gitSvc.diff(input)))
})
