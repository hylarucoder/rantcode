import { os } from '@orpc/server'

import { okResponseSchema, updateInfoSchema, updateStateSchema } from '@shared/orpc/schemas'

import { updateService } from '../../updater'

export const updaterRouter = os.router({
  getInfo: os.output(updateInfoSchema).handler(async () => {
    return {
      channel: updateService.getChannel(),
      currentVersion: updateService.getVersion(),
      state: updateService.getState()
    }
  }),
  checkForUpdates: os.output(updateStateSchema).handler(async () => {
    return updateService.checkForUpdates()
  }),
  downloadUpdate: os.output(okResponseSchema).handler(async () => {
    await updateService.downloadUpdate()
    return { ok: true }
  }),
  quitAndInstall: os.output(okResponseSchema).handler(async () => {
    updateService.quitAndInstall()
    return { ok: true }
  })
})
