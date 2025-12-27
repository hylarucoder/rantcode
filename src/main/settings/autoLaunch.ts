import { app } from 'electron'
import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { loggerService } from '../services/loggerService'

const log = loggerService.child('autoLaunch')

export async function applyAutoLaunch(enabled: boolean): Promise<void> {
  try {
    if (process.platform === 'darwin' || process.platform === 'win32') {
      app.setLoginItemSettings({ openAtLogin: enabled, args: [] })
      return
    }

    // Linux: write desktop entry to ~/.config/autostart
    const home = process.env.HOME || process.env.USERPROFILE || ''
    if (!home) return
    const dir = path.join(home, '.config', 'autostart')
    const file = path.join(dir, 'rantnote.desktop')
    await fs.mkdir(dir, { recursive: true })
    if (!enabled) {
      try {
        await fs.unlink(file)
      } catch (err) {
        log.debug('unlink-autostart-file-failed', { file, error: err })
      }
      return
    }
    const exec = process.execPath
    const desktop =
      `
[Desktop Entry]
Type=Application
Name=Rantnote
Comment=Rantnote
Exec=${exec}
X-GNOME-Autostart-enabled=true
`.trim() + '\n'
    await fs.writeFile(file, desktop, 'utf8')
  } catch {
    // ignore
  }
}
