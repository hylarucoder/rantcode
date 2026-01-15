import { os } from '@orpc/server'

import {
  fsFileSchema,
  fsReadInputSchema,
  fsRemoveInputSchema,
  fsCreateInputSchema,
  fsRenameInputSchema,
  fsRemoveDirInputSchema,
  fsMoveInputSchema,
  fsMoveOutputSchema,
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
    .handler(withInputErrorHandler('fs.remove', (input) => fsSvc.remove(input))),
  create: os
    .input(fsCreateInputSchema)
    .output(okResponseSchema)
    .handler(withInputErrorHandler('fs.create', (input) => fsSvc.create(input))),
  rename: os
    .input(fsRenameInputSchema)
    .output(okResponseSchema)
    .handler(withInputErrorHandler('fs.rename', (input) => fsSvc.rename(input))),
  removeDir: os
    .input(fsRemoveDirInputSchema)
    .output(okResponseSchema)
    .handler(withInputErrorHandler('fs.removeDir', (input) => fsSvc.removeDir(input))),
  move: os
    .input(fsMoveInputSchema)
    .output(fsMoveOutputSchema)
    .handler(withInputErrorHandler('fs.move', (input) => fsSvc.move(input)))
})

// Export service for reuse
export { fsSvc }
