import { BrowserWindow } from 'electron'
import { os } from '@orpc/server'
import { z } from 'zod'

import { generalSettingsSchema } from '@shared/orpc/schemas'

import { readGeneralSettings, writeGeneralSettings } from '../../settings/general'
import { withErrorHandler, withInputErrorHandler } from '../context'

export const appRouter = os.router({
  getGeneral: os
    .output(generalSettingsSchema)
    .handler(withErrorHandler('app.getGeneral', async () => readGeneralSettings())),
  setGeneral: os
    .input(generalSettingsSchema)
    .output(generalSettingsSchema)
    .handler(
      withInputErrorHandler('app.setGeneral', async (input) => {
        await writeGeneralSettings(input)
        return input
      })
    ),
  toggleMaximize: os.output(z.void()).handler(
    withErrorHandler('app.toggleMaximize', async () => {
      const win = BrowserWindow.getFocusedWindow()
      if (!win) return
      if (win.isMaximized()) win.unmaximize()
      else win.maximize()
    })
  )
})
