// Actualizaciones de la app (ver ../updates.ts).
import { handle } from '../rpc'
import { checkForUpdates, installUpdate, openDownloadPage, startUpdates, updateState } from '../updates'

export function register(): void {
  if (process.platform === 'win32' || process.platform === 'darwin') {
    // The upstream updater targets Aula. StudyDesk uses its own signed release feed.
    const disabled = () => ({ status: 'unsupported', blocked: 'dev' } as const)
    handle('updates.state', disabled)
    handle('updates.check', disabled)
    handle('updates.install', () => {})
    handle('updates.openDownloadPage', () => {})
    return
  }
  handle('updates.state', () => updateState())
  handle('updates.check', () => checkForUpdates(true))
  handle('updates.install', () => installUpdate())
  handle('updates.openDownloadPage', () => openDownloadPage())
  startUpdates()
}
