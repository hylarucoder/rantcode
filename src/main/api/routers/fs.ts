import { os } from '@orpc/server'

import {
  fsFileSchema,
  fsReadInputSchema,
  fsRemoveInputSchema,
  fsTreeInputSchema,
  fsTreeNodeSchema,
  fsWriteInputSchema,
  okResponseSchema
} from '@shared/orpc/schemas'

import { FsService } from '../../services/fs'
import { withInputErrorHandler } from '../context'

const fsSvc = new FsService()

export const fsRouter = os.router({
  tree: os
    .input(fsTreeInputSchema)
    .output(fsTreeNodeSchema)
    .handler(withInputErrorHandler('fs.tree', (input) => fsSvc.tree(input))),
  read: os
    .input(fsReadInputSchema)
    .output(fsFileSchema)
    .handler(withInputErrorHandler('fs.read', (input) => fsSvc.read(input))),
  write: os
    .input(fsWriteInputSchema)
    .output(okResponseSchema)
    .handler(withInputErrorHandler('fs.write', (input) => fsSvc.write(input))),
  remove: os
    .input(fsRemoveInputSchema)
    .output(okResponseSchema)
    .handler(withInputErrorHandler('fs.remove', (input) => fsSvc.remove(input)))
})

// Export service for reuse
export { fsSvc }
