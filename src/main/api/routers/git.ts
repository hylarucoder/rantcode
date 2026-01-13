import { os } from '@orpc/server'

import {
  gitDiffInputSchema,
  gitDiffSchema,
  gitStatusInputSchema,
  gitStatusSchema
} from '@shared/orpc/schemas'

import { GitService } from '../../services/git'
import { withVaultContext } from '../context'

const gitSvc = new GitService()

export const gitRouter = os.router({
  status: os
    .input(gitStatusInputSchema)
    .output(gitStatusSchema)
    .handler(withVaultContext('git.status', (input) => gitSvc.status(input))),
  diff: os
    .input(gitDiffInputSchema)
    .output(gitDiffSchema)
    .handler(withVaultContext('git.diff', (input) => gitSvc.diff(input)))
})
