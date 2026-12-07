// Menú nativo de la app: lo de siempre en cada sistema (Edición para copiar y pegar, Ventana, Ayuda) y los atajos de Aula
// (ir a cada pantalla, nuevo curso, ajustes, preguntar a Aula y, al final de Ayuda, «Apoyar a Aula…»). Los comandos llegan a
// la interfaz como 'app.command'.
import { app, Menu, shell, type MenuItemConstructorOptions } from 'electron'
import type { AppCommand } from '@shared/ipc/contract'
import { getSettings, onSettingsChange } from '@main/services/settings'
import { paths } from '@main/services/paths'
import { emit } from './rpc'
import { getMainWindow } from './window'
import { reveal } from './visibility'
import { AULA_COPYRIGHT } from '@shared/legal'

type Lang = 'es' | 'en' | 'zh'

const TEXT = {
  zh: {
    about:'关于 StudyDesk', settings:'设置…', services:'服务', hide:'隐藏 StudyDesk', hideOthers:'隐藏其他窗口', showAll:'显示全部', quit:'退出 StudyDesk',
    file:'文件', newCourse:'新建课程…', importCourse:'导入课程…', close:'关闭窗口',
    edit:'编辑', undo:'撤销', redo:'重做', cut:'剪切', copy:'复制', paste:'粘贴', pasteMatch:'粘贴并匹配样式', del:'删除', selectAll:'全选', find:'搜索…',
    view:'视图', sidebar:'显示或隐藏侧栏', zoomIn:'放大', zoomOut:'缩小', zoomReset:'实际大小', fullscreen:'全屏', reload:'重新加载', devtools:'开发者工具',
    go:'前往', home:'今天', chat:'导师', calendar:'日历', tools:'工具', documents:'文档', inbox:'收件箱', stats:'统计', back:'返回', forward:'前进', ask:'询问导师',
    window:'窗口', minimize:'最小化', zoom:'缩放', front:'全部移到前面',
    help:'帮助', report:'使用、隐私与反馈…', logs:'查看日志', data:'打开数据文件夹', support:'支持上游 Aula…', legal:'GNU AGPL v3 自由软件 · 不提供担保'
  },
  es: {
    about: 'Acerca de StudyDesk', settings: 'Ajustes…', services: 'Servicios', hide: 'Ocultar StudyDesk', hideOthers: 'Ocultar otros', showAll: 'Mostrar todo', quit: 'Salir de StudyDesk',
    file: 'Archivo', newCourse: 'Nuevo curso…', importCourse: 'Importar curso…', close: 'Cerrar ventana',
    edit: 'Edición', undo: 'Deshacer', redo: 'Rehacer', cut: 'Cortar', copy: 'Copiar', paste: 'Pegar', pasteMatch: 'Pegar con el mismo estilo', del: 'Eliminar', selectAll: 'Seleccionar todo', find: 'Buscar en StudyDesk…',
    view: 'Ver', sidebar: 'Mostrar u ocultar la barra lateral', zoomIn: 'Aumentar', zoomOut: 'Reducir', zoomReset: 'Tamaño real', fullscreen: 'Pantalla completa', reload: 'Recargar', devtools: 'Herramientas de desarrollo',
    go: 'Ir', home: 'Hoy', chat: 'StudyDesk', calendar: 'Calendario', tools: 'Herramientas', documents: 'Documentos', inbox: 'Novedades', stats: 'Estadísticas', back: 'Atrás', forward: 'Adelante', ask: 'Preguntar a StudyDesk',
    window: 'Ventana', minimize: 'Minimizar', zoom: 'Zoom', front: 'Traer todo al frente',
    help: 'Ayuda', report: 'Guía de StudyDesk…', logs: 'Mostrar los registros', data: 'Mostrar la carpeta de datos', support: 'Apoyar a Aula…',
    legal: 'Software libre con la licencia GNU AGPL v3 · Sin ninguna garantía'
  },
  en: {
    about: 'About StudyDesk', settings: 'Settings…', services: 'Services', hide: 'Hide StudyDesk', hideOthers: 'Hide Others', showAll: 'Show All', quit: 'Quit StudyDesk',
    file: 'File', newCourse: 'New Course…', importCourse: 'Import Course…', close: 'Close Window',
    edit: 'Edit', undo: 'Undo', redo: 'Redo', cut: 'Cut', copy: 'Copy', paste: 'Paste', pasteMatch: 'Paste and Match Style', del: 'Delete', selectAll: 'Select All', find: 'Search StudyDesk…',
    view: 'View', sidebar: 'Show or Hide Sidebar', zoomIn: 'Zoom In', zoomOut: 'Zoom Out', zoomReset: 'Actual Size', fullscreen: 'Full Screen', reload: 'Reload', devtools: 'Developer Tools',
    go: 'Go', home: 'Today', chat: 'StudyDesk', calendar: 'Calendar', tools: 'Tools', documents: 'Documents', inbox: 'Inbox', stats: 'Statistics', back: 'Back', forward: 'Forward', ask: 'Ask StudyDesk',
    window: 'Window', minimize: 'Minimize', zoom: 'Zoom', front: 'Bring All to Front',
    help: 'Help', report: 'StudyDesk Guide…', logs: 'Show Logs', data: 'Show Data Folder', support: 'Support Aula…',
    legal: 'Free software under the GNU AGPL v3 · No warranty'
  }
} as const

import { join } from 'node:path'

/** Idioma del menú: el de los ajustes o, con «sistema», el del sistema si es español. */
export function menuLanguage(pref: string, locale: string): Lang {
  if (pref === 'es' || pref === 'en' || pref === 'zh') return pref
  if (locale.toLowerCase().startsWith('zh')) return 'zh'
  return locale.toLowerCase().startsWith('es') ? 'es' : 'en'
}

function send(command: AppCommand): void {
  reveal(getMainWindow(), { focus: false })
  emit('app.command', { command })
}

export function buildMenuTemplate(lang: Lang, platform: NodeJS.Platform, dev: boolean): MenuItemConstructorOptions[] {
  const t = TEXT[lang]
  const mac = platform === 'darwin'
  const cmd = (label: string, command: AppCommand, accelerator?: string): MenuItemConstructorOptions => ({ label, accelerator, click: () => send(command) })
  const appMenu: MenuItemConstructorOptions = {
    label: 'StudyDesk',
    submenu: [
      { label: t.about, role: 'about' },
      { type: 'separator' },
      cmd(t.settings, 'settings', 'CmdOrCtrl+,'),
      { type: 'separator' },
      // los Servicios del sistema sobre el texto seleccionado (buscar, consultar, hablar…)
      { label: t.services, role: 'services' },
      { type: 'separator' },
      { label: t.hide, role: 'hide' },
      { label: t.hideOthers, role: 'hideOthers' },
      { label: t.showAll, role: 'unhide' },
      { type: 'separator' },
      { label: t.quit, role: 'quit' }
    ]
  }
  const file: MenuItemConstructorOptions = {
    label: t.file,
    submenu: [
      cmd(t.newCourse, 'newCourse', 'CmdOrCtrl+N'),
      cmd(t.importCourse, 'importCourse', 'CmdOrCtrl+O'),
      { type: 'separator' },
      ...(mac ? [{ label: t.close, role: 'close' } as MenuItemConstructorOptions] : [cmd(t.settings, 'settings', 'CmdOrCtrl+,'), { type: 'separator' } as MenuItemConstructorOptions, { label: t.quit, role: 'quit' } as MenuItemConstructorOptions])
    ]
  }
  const edit: MenuItemConstructorOptions = {
    label: t.edit,
    submenu: [
      { label: t.undo, role: 'undo' },
      { label: t.redo, role: 'redo' },
      { type: 'separator' },
      { label: t.cut, role: 'cut' },
      { label: t.copy, role: 'copy' },
      { label: t.paste, role: 'paste' },
      ...(mac ? [{ label: t.pasteMatch, role: 'pasteAndMatchStyle' } as MenuItemConstructorOptions] : []),
      { label: t.del, role: 'delete' },
      { label: t.selectAll, role: 'selectAll' },
      { type: 'separator' },
      cmd(t.find, 'search', 'CmdOrCtrl+K')
    ]
  }
  const view: MenuItemConstructorOptions = {
    label: t.view,
    submenu: [
      cmd(t.sidebar, 'toggleSidebar', mac ? 'Cmd+Ctrl+S' : 'Ctrl+\\'),
      { type: 'separator' },
      { label: t.zoomReset, role: 'resetZoom' },
      { label: t.zoomIn, role: 'zoomIn' },
      { label: t.zoomOut, role: 'zoomOut' },
      { type: 'separator' },
      { label: t.fullscreen, role: 'togglefullscreen' },
      ...(dev ? [{ type: 'separator' } as MenuItemConstructorOptions, { label: t.reload, role: 'reload' } as MenuItemConstructorOptions, { label: t.devtools, role: 'toggleDevTools' } as MenuItemConstructorOptions] : [])
    ]
  }
  const go: MenuItemConstructorOptions = {
    label: t.go,
    submenu: [
      // en el orden de la barra lateral
      cmd(t.home, 'goHome', 'CmdOrCtrl+1'),
      cmd(t.chat, 'goChat', 'CmdOrCtrl+2'),
      cmd(t.inbox, 'goInbox', 'CmdOrCtrl+3'),
      cmd(t.calendar, 'goCalendar', 'CmdOrCtrl+4'),
      cmd(t.documents, 'goDocuments', 'CmdOrCtrl+5'),
      cmd(t.tools, 'goTools', 'CmdOrCtrl+6'),
      cmd(t.stats, 'goStats', 'CmdOrCtrl+7'),
      { type: 'separator' },
      cmd(t.back, 'back', mac ? 'Cmd+[' : 'Alt+Left'),
      cmd(t.forward, 'forward', mac ? 'Cmd+]' : 'Alt+Right'),
      { type: 'separator' },
      cmd(t.ask, 'askAula', 'CmdOrCtrl+J')
    ]
  }
  const windowMenu: MenuItemConstructorOptions = {
    label: t.window,
    role: 'window',
    submenu: mac
      ? [{ label: t.minimize, role: 'minimize' }, { label: t.zoom, role: 'zoom' }, { type: 'separator' }, { label: t.front, role: 'front' }]
      : [{ label: t.minimize, role: 'minimize' }, { label: t.close, role: 'close' }]
  }
  const help: MenuItemConstructorOptions = {
    label: t.help,
    role: 'help',
    submenu: [
      { label: t.report, click: () => void shell.openPath(join(process.resourcesPath, 'StudyDesk-Guide.txt')) },
      { type: 'separator' },
      { label: t.logs, click: () => void shell.openPath(paths.logs()) },
      { label: t.data, click: () => void shell.openPath(paths.root()) },
    ]
  }
  return [...(mac ? [appMenu] : []), file, edit, view, go, windowMenu, help]
}

/** Pone el menú y lo rehace cuando cambia el idioma. */
export function installMenu(): void {
  let lang: Lang | null = null
  const apply = (pref: string) => {
    const next = menuLanguage(pref, app.getLocale())
    if (next === lang) return
    lang = next
    Menu.setApplicationMenu(Menu.buildFromTemplate(buildMenuTemplate(next, process.platform, !app.isPackaged)))
    app.setAboutPanelOptions({ applicationName: 'StudyDesk', applicationVersion: app.getVersion(), copyright: aboutCopyright(next) })
  }
  apply(getSettings().general.language)
  onSettingsChange((s) => apply(s.general.language))
}

/** El panel «Acerca de» de macOS: el aviso de copyright y de la licencia (AGPL v3, §0). */
export function aboutCopyright(lang: Lang): string {
  return `${AULA_COPYRIGHT}\n${TEXT[lang].legal}`
}
