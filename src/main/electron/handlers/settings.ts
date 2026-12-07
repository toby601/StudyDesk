import { app, BrowserWindow, dialog, type SaveDialogOptions } from 'electron'
import { extname, join } from 'node:path'
import { handle, emit } from '../rpc'
import { paths } from '@main/services/paths'
import { log } from '@main/services/log'
import { existsSync, readFileSync, unlinkSync } from 'node:fs'
import { backupLibrary, chooseLibrary, libraries, restoreLibrary } from '@main/services/settings/libraryBackup'
import { scheduleDataWipe } from '@main/services/settings/data'
import { getSettings, updateSettings, onSettingsChange } from '@main/services/settings'
import { invalidArgs } from '@main/services/errors'
import { uiLanguage } from '@main/services/settings/uiLanguage'
import { setSystemLanguagesSource, systemLanguages } from '@main/services/settings/courseLanguage'
import { tr } from '@shared/ai/i18n'
import { sanitizeSettingsPatch, SettingsPatchError } from '@shared/settings/patch'

export function register(): void {
  handle('settings.get', () => getSettings())
  handle('settings.update', (patch) => {
    // solo campos sencillos y comprobados: la IA y las cuentas se cambian con sus propios métodos
    let clean
    try {
      clean = sanitizeSettingsPatch(patch)
    } catch (err) {
      throw invalidArgs(err instanceof SettingsPatchError ? err.message : tr('Ajustes no válidos', 'Invalid settings'))
    }
    return updateSettings(clean)
  })
  onSettingsChange((s) => emit('settings.changed', s))
  // «Idioma de los cursos nuevos» en «auto»: los idiomas preferidos del sistema (no los de Chromium), para el formulario,
  // el chat y el servidor
  setSystemLanguagesSource(() => app.getPreferredSystemLanguages())
  handle('settings.systemLanguages', () => systemLanguages())

  const base = process.env.STUDYDESK_HOME || join(app.getPath('appData'), 'StudyDesk')
  handle('data.libraries', () => {
    const ids = libraries(base)
    return { current: ids.find(id => join(base + '-libraries', id) === paths.root()) ?? '', ids }
  })
  handle('data.restoreLibrary', async (_, ctx) => {
    if (ctx.remote) throw invalidArgs('Desktop only')
    const result = await dialog.showOpenDialog({ properties: ['openFile'], filters: [{ name: 'StudyDesk ZIP', extensions: ['zip'] }] })
    if (result.canceled || !result.filePaths[0]) return null
    return restoreLibrary(base, result.filePaths[0])
  })
  handle('data.selectLibrary', ({ id }, ctx) => {
    if (ctx.remote || typeof id !== 'string') throw invalidArgs('Desktop only')
    chooseLibrary(base, id)
    setTimeout(() => { app.relaunch(); app.quit() }, 350)
  })
  handle('data.draftImport', ({ ack }, ctx) => {
    if (ctx.remote) throw invalidArgs('Desktop only')
    const file = join(paths.root(), 'draft-restore.json')
    if (!existsSync(file)) return null
    if (ack) { unlinkSync(file); return null }
    return JSON.parse(readFileSync(file, 'utf8'))
  })
  handle('data.exportAll', async (_args, ctx) => {
    const day = new Date().toISOString().slice(0, 10)
    const opts: SaveDialogOptions = {
      title: words().exportTitle,
      defaultPath: join(app.getPath('documents'), `Aula ${day}.zip`),
      filters: [{ name: 'ZIP', extensions: ['zip'] }]
    }
    const win = BrowserWindow.fromWebContents(ctx.sender)
    const choice = win ? await dialog.showSaveDialog(win, opts) : await dialog.showSaveDialog(opts)
    if (choice.canceled || !choice.filePath) return null
    const path = extname(choice.filePath) ? choice.filePath : `${choice.filePath}.zip`
    const entries = await ctx.sender.executeJavaScript("Object.entries(localStorage).filter(([key]) => ['studydesk.composer.v1:', 'tutor.active.', 'studydesk.exam.v1:'].some(prefix => key.startsWith(prefix)))")
    await backupLibrary(paths.root(), path, entries)
    return { path }
  })

  handle('data.deleteAll', () => {
    // se borra al arrancar otra vez, antes de abrir nada (aquí hay archivos abiertos y servicios escribiendo)
    scheduleDataWipe(paths.root())
    log.info('Borrar todos los datos: Aula se reinicia y vacía la carpeta de datos')
    setTimeout(() => {
      app.relaunch()
      app.exit(0)
    }, 150)
  })
}

function words(): { exportTitle: string } {
  return { exportTitle: uiLanguage() === 'es' ? 'Exportar todos tus datos' : 'Export all your data' }
}
