import { downloadPackage, onlineCatalog } from '@main/services/pluginDownload'
import { extensionList, manageExtension, runExtension } from '@main/services/extensions'
import { plugins, updatePlugins, exportVault, recipe, standard } from '@main/services/vault'
import { app, BrowserWindow, dialog, type SaveDialogOptions } from 'electron'
import { extname, join } from 'node:path'
import { handle, emit } from '../rpc'
import { paths } from '@main/services/paths'
import { log } from '@main/services/log'
import { mkdtempSync, rmSync, realpathSync, existsSync, readFileSync, unlinkSync } from 'node:fs'
import { registerLibrary, location, backupLibrary, chooseLibrary, libraries, restoreLibrary } from '@main/services/settings/libraryBackup'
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
  const profile = app.getPath('userData')
  let catalog: Awaited<ReturnType<typeof onlineCatalog>> = []
  handle('extensions.online', async (_, ctx) => {
    if (ctx.remote) throw invalidArgs('Desktop only')
    catalog = await onlineCatalog()
    return catalog
  })
  handle('extensions.list', (_, ctx) => {
    if (ctx.remote) throw invalidArgs('Desktop only')
    return extensionList(profile)
  })
  handle('extensions.manage', async ({ action, id, permission, key }, ctx) => {
    if (ctx.remote) throw invalidArgs('Desktop only')
    const confirm: NonNullable<Parameters<typeof manageExtension>[6]> = (before, after) => {
      const access = (item: typeof after) => [...(item.permissions ?? []), ...item.events]
      const old = before ? access(before) : []
      const added = access(after).filter(name => !old.includes(name))
      return dialog.showMessageBoxSync({
        type: 'question', buttons: ['取消 / Cancel', '确认 / Confirm'], defaultId: 0, cancelId: 0,
        message: [after.id, before?.version, '→', after.version || 'legacy'].join(' '),
        detail: [
          action === 'online' ? 'toby601/StudyDesk · plugins' : action === 'github' ? permission : '',
          '新增权限 / Added access · ' + (added.join(', ') || '—'),
          '全部权限 / All access · ' + (access(after).join(', ') || '—'),
          '安装后默认停用。切换版本将清空插件状态和授权。Disabled after install. Version changes reset state and grants.'
        ].filter(Boolean).join('\n')
      }) === 1
    }
    if (action === 'online') {
      const entry = catalog.find(item => item.id === id && item.sha256 === key)
      if (!entry) throw Error('Refresh catalog')
      const data = await downloadPackage(entry.url, entry.sha256)
      const manifest = JSON.parse(data)
      for (const field of ['id','version','command','description','permissions','events'] as const) {
        const value = field === 'permissions' ? manifest[field] ?? [] : manifest[field]
        if (JSON.stringify(value) !== JSON.stringify(entry[field])) throw Error('Catalog mismatch')
      }
      manageExtension(profile, 'github', id, undefined, undefined, undefined, confirm, data)
    } else if (action === 'github') {
      const data = await downloadPackage(permission ?? '', key ?? '')
      manageExtension(profile, action, id, undefined, undefined, undefined, confirm, data)
    } else if (action === 'rollback') {
      manageExtension(profile, action, id, undefined, undefined, undefined, confirm)
    } else if (action === 'install' || action === 'update') {
      const pick = await dialog.showOpenDialog({ properties: ['openFile'], filters: [{ name: 'StudyDesk JS', extensions: ['sdplugin', 'json'] }] })
      if (pick.canceled || !pick.filePaths[0]) return
      manageExtension(profile, action, id, pick.filePaths[0], undefined, undefined, confirm)
    } else manageExtension(profile, action, id, undefined, permission, key)
  })
  handle('extensions.run', ({ id, event, page }, ctx) => {
    if (ctx.remote) throw invalidArgs('Desktop only')
    return runExtension(profile, id, event, page, paths.root())
  })
  handle('data.plugins', (_, ctx) => {
    if (ctx.remote) throw invalidArgs('Desktop only')
    return plugins(profile)
  })
  handle('data.managePlugin', async (args, ctx) => {
    if (ctx.remote) throw invalidArgs('Desktop only')
    if (args.action === 'install') {
      const pick = await dialog.showOpenDialog({ properties: ['openFile'], filters: [{ name: 'StudyDesk plugin', extensions: ['json'] }] })
      if (pick.canceled || !pick.filePaths[0]) return
      const manifest = await recipe(pick.filePaths[0])
      updatePlugins(profile, 'install', manifest.id, manifest)
    } else updatePlugins(profile, args.action, args.id)
  })
  handle('data.vault', async (args, ctx) => {
    if (ctx.remote || typeof args?.custom !== 'boolean') throw invalidArgs('Desktop only')
    let plugin = standard
    if (args.pluginId !== undefined) {
      const entry = plugins(profile).find(item => item.manifest.id === args.pluginId)
      if (!entry?.enabled) throw invalidArgs('Plugin disabled')
      plugin = entry.manifest
    } else if (args.custom) {
      const pick = await dialog.showOpenDialog({ properties: ['openFile'], filters: [{ name: 'StudyDesk plugin', extensions: ['json'] }] })
      if (pick.canceled || !pick.filePaths[0]) return null
      plugin = await recipe(pick.filePaths[0])
    }
    const zh = app.getLocale().startsWith('zh')
    const answer = await dialog.showMessageBox({
      type: 'question', defaultId: 0, cancelId: 0,
      buttons: zh ? ['取消', '选择保存位置'] : ['Cancel', 'Choose destination'],
      message: zh ? '导出当前资料库中所有课程的标题和以下内容？' : 'Export all course titles and the following fields?',
      detail: [plugin.id, plugin.format, ...plugin.sections.map(k => zh ? { topics: '主题与摘要', objectives: '学习目标', glossary: '术语表', notes: '个人笔记', attempts: '练习记录', reviews: '卡片到期时间' }[k] : k)].join(' · ')
    })
    if (answer.response !== 1) return null
    const target = await dialog.showOpenDialog({ properties: ['openDirectory', 'createDirectory'] })
    if (target.canceled || !target.filePaths[0]) return null
    if (args.pluginId !== undefined && !plugins(profile).some(item => item.enabled &&
      JSON.stringify(item.manifest) === JSON.stringify(plugin))) throw invalidArgs('Plugin changed')
    return exportVault(paths.root(), target.filePaths[0], plugin)
  })
  handle('data.libraries', () => {
    const ids = libraries(base)
    const locations = Object.fromEntries(ids.map(id => [id, location(base, id)]))
    return { current: ids.find(id => locations[id] === paths.root()) ?? '', ids, locations }
  })
  handle('data.folderLibrary', async (args, ctx) => {
    if (ctx.remote || typeof args?.create !== 'boolean') throw invalidArgs('Desktop only')
    const pick = await dialog.showOpenDialog({ properties: ['openDirectory', 'createDirectory'] })
    if (pick.canceled || !pick.filePaths[0]) return null
    const folder = realpathSync(pick.filePaths[0])
    for (const root of [base, paths.root(), base + '-libraries', base + '-profiles']) {
      if (folder === root || folder.startsWith(join(root, '/'))) throw Error('Choose a separate folder')
    }
    return registerLibrary(base, folder, args.create)
  })
  handle('data.copyLibrary', async (_, ctx) => {
    if (ctx.remote) throw invalidArgs('Desktop only')
    const pick = await dialog.showOpenDialog({ properties: ['openDirectory', 'createDirectory'] })
    if (pick.canceled || !pick.filePaths[0]) return null
    const dest = realpathSync(pick.filePaths[0])
    const source = realpathSync(paths.root())
    if (dest === source || dest.startsWith(join(source, '/'))) throw Error('Choose a folder outside the current library')
    const temp = mkdtempSync(join(app.getPath('temp'), 'StudyDesk-copy-'))
    try {
      const archive = join(temp, 'copy.zip')
      const entries = await ctx.sender.executeJavaScript("Object.entries(localStorage).filter(([key]) => ['studydesk.composer.v1:', 'tutor.active.', 'studydesk.exam.v1:'].some(prefix => key.startsWith(prefix)))")
      await backupLibrary(source, archive, entries)
      return await restoreLibrary(base, archive, dest)
    } finally { rmSync(temp, { recursive: true, force: true }) }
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
