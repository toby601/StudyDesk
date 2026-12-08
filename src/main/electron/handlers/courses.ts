import { textOf } from '@main/services/search/library'
import { knowledge } from '@shared/knowledge'
import { writeFileAtomic } from '@main/services/fs'
import { createHash } from 'node:crypto'
import { readFileSync, mkdirSync } from 'node:fs'
import { NoteFolder, folderIdentity, type Binding } from '@main/services/noteFolder'
import { CourseNotes, exportNote, preserveNote, readNote } from '@main/services/courseNote'
import { suggestNote } from '@main/services/extensions'
import { uiTemplate } from '@shared/ai/translatedUI'
// IPC de cursos, progreso e historial de cambios (dominio «courses»). La lógica vive en `@main/services/store`; aquí solo se
// validan los argumentos, se abren los diálogos de guardar/abrir y se avisa a la interfaz de los cambios.
import { app, BrowserWindow, dialog, shell, type OpenDialogOptions, type SaveDialogOptions } from 'electron'
import { existsSync, statSync } from 'node:fs'
import { extname, isAbsolute, join } from 'node:path'
import { parseJSON, stringifyJSON } from '@engine/base/json'
import {
  applyCourseMetaPatch, decodeProgress, encodeProgress, orderedSkills, parseCourseMetaPatch,
  type ChangeGroupSummary, type ItemID, type Pack, type StudyProgress, type UndoOptions
} from '@shared/schema'
import { AulaError, invalidArgs } from '@main/services/errors'
import { userFiles } from '@main/services/userFiles'
import { courseTranscripts } from '@main/services/store/transcripts'
import { freePath } from '@main/services/documents/saving'
import { log } from '@main/services/log'
import { uiLanguage } from '@main/services/settings/uiLanguage'
import {
  getLibrary, HistoryError, ImportCancelled, installSampleCourses, LibraryError, migrateWelcomeTone, LockTimeoutError, notifyCourseChanged, onCourseChanged, onProgressChanged, PackZipError,
  SafePath, startCourseWatcher, groupCourseIDs, type DuplicateChoice, type PackStore
} from '@main/services/store'
import { emit, handle, type RpcContext } from '../rpc'
import { tr } from '@shared/ai/i18n'
import { generationService } from './generation'

const PACK_EXTENSIONS = ['aulapack', 'zip']

/** En la app empaquetada, `resources/` también está fuera del asar (asarUnpack): copiar carpetas desde ahí es seguro. */
function unpackedPath(p: string): string {
  const unpacked = p.replace(/app\.asar([\\/])/, 'app.asar.unpacked$1')
  return unpacked !== p && existsSync(unpacked) ? unpacked : p
}

export function register(): void {
  const lib = getLibrary()
  // primer arranque: la biblioteca vacía recibe los cursos de ejemplo
  try {
    // en el idioma de la interfaz: en español, los de siempre; en inglés, la bienvenida traducida y el de trigonometría
    const installed = installSampleCourses(lib, {
      onlyIfEmpty: true,
      language: uiLanguage(),
      bundledCourseDir: unpackedPath(join(__dirname, '../../resources/demo-course/Packs/exam-2-math112'))
    })
    if (installed.length) log.info(`Cursos de ejemplo instalados: ${installed.join(', ')}`)
    // la bienvenida de versiones anteriores era ciruela (violeta): pasa a ámbar
    const retoned = migrateWelcomeTone(lib)
    if (retoned.length) log.info(`Bienvenida en ámbar: ${retoned.join(', ')}`)
  } catch (err) {
    log.warn('No se pudieron instalar los cursos de ejemplo', err)
  }
  onCourseChanged((packId) => emit('courses.changed', { packId }))
  onProgressChanged((packId) => emit('progress.changed', { packId }))
  startCourseWatcher()

  handle('courses.list', () => getLibrary().listPacks())

  handle('courses.transcripts', args => guard(() => courseTranscripts(requireStore(packIdArg(args)).directory)))
  handle('courses.versions', (args) => guard(() => getLibrary().listVersions(packIdArg(args))))
  handle('courses.openVersion', async (args) => ({
    id: await guardAsync(() => getLibrary().openVersion(packIdArg(args), idField(args, 'key')))
  }))

  handle('courses.get', (args) => {
    const store = getLibrary().openPack(packIdArg(args))
    return store ? guard(() => store.loadPack()) : null
  })

  handle('courses.getSkill', (args) => {
    const store = getLibrary().openPack(packIdArg(args))
    const skillId = idField(args, 'skillId')
    if (!store || !store.hasSkill(skillId)) return null
    return guard(() => store.loadSkill(skillId))
  })

  handle('courses.getSkills', (args) => {
    const store = requireStore(packIdArg(args))
    const pack = guard(() => store.loadPack())
    // en el orden del plan; las que no están en el plan (archivos sueltos), al final
    const planned = orderedSkills(pack).map((s) => s.id)
    const rest = store.skillIDs().filter((id) => !planned.includes(id))
    return store.loadSkills([...planned, ...rest])
  })

  handle('courses.update', (args) => {
    const store = requireStore(packIdArg(args))
    const parsed = parseCourseMetaPatch((args as { patch?: unknown } | undefined)?.patch)
    if (!parsed.ok) throw invalidArgs(parsed.error)
    return guard((): Pack => {
      store.updatePack((p) => { applyCourseMetaPatch(p, parsed.patch) })
      return store.loadPack()
    })
  })

  handle('courses.delete', async (args) => {
    const id = packIdArg(args)
    requireStore(id)
    const remove = (): Promise<void> => guardAsync(() => getLibrary().deletePack(id, (dir) => shell.trashItem(dir)))
    // primero se detiene el equipo que lo está escribiendo (si no, sigue gastando y vuelve a crear la carpeta del curso) y,
    // mientras va a la papelera, no empieza otro
    const g = generationService()
    await (g ? g.removePack(id, remove) : remove())
  })

  handle('courses.export', async (args, ctx) => {
    const store = requireStore(packIdArg(args))
    const includeProgress = optionalBool(args, 'includeProgress') ?? false
    const title = guard(() => store.loadPack()).title
    const labels = words()
    const suffix = includeProgress ? `${labels.backupLabel} ${localFileTimestamp(new Date())}` : labels.courseOnly
    const base = `${safeFileName(title) || store.id} - ${suffix}`
    const opts: SaveDialogOptions = {
      title: includeProgress ? labels.backupTitle : labels.exportTitle,
      defaultPath: freePath(app.getPath('documents'), base, 'aulapack'),
      filters: [{ name: labels.packFilter, extensions: ['aulapack'] }]
    }
    const win = windowOf(ctx)
    const choice = win ? await dialog.showSaveDialog(win, opts) : await dialog.showSaveDialog(opts)
    if (choice.canceled || !choice.filePath) return null
    const path = extname(choice.filePath) ? choice.filePath : `${choice.filePath}.aulapack`
    await guardAsync(() => getLibrary().exportPack(store.id, path, { includeProgress, includeTutorTranscripts: includeProgress && optionalBool(args, 'includeTutorTranscripts') === true }))
    return { path }
  })

  handle('courses.import', async (args, ctx) => {
    let path = optionalString(args, 'path')
    if (path !== undefined) {
      if (!isAbsolute(path) || !PACK_EXTENSIONS.includes(extname(path).slice(1).toLowerCase())) throw invalidArgs(tr('Elige un archivo .aulapack', 'Choose an .aulapack file'))
      if (!existsSync(path) || !statSync(path).isFile()) throw new AulaError('not_found', tr('Ese archivo no existe', 'That file doesn’t exist'))
      userFiles.check([path], ctx.remote?.deviceId) // solo uno que soltó o eligió el estudiante
    } else {
      const opts: OpenDialogOptions = {
        title: words().importTitle, properties: ['openFile'],
        filters: [{ name: words().packFilter, extensions: PACK_EXTENSIONS }]
      }
      const win = windowOf(ctx)
      const choice = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts)
      if (choice.canceled || !choice.filePaths[0]) return null
      path = choice.filePaths[0]
    }
    const file = path
    // el curso ya está (J2-24): se pregunta si conservar los dos o sustituirlo (o lo que diga `ifDuplicate`)
    const given = duplicateChoiceArg(args)
    const win = windowOf(ctx)
    const ask = async (existing: { title: string }, incomingHasProgress: boolean, unmatchedAnnotations: boolean): Promise<DuplicateChoice> => {
      const w = words()
      const detail = [w.duplicateDetail(incomingHasProgress)]
      if (unmatchedAnnotations) detail.push(tr(
        'Hay material anotado que ha cambiado o ya no se puede identificar. Conservar los dos permite consultar las marcas en el original. Sustituir archiva esas marcas con el curso anterior en Eliminados.',
        'Some annotated materials have changed or could not be matched. Keep both to read your marks on the original. Replace archives those marks with the previous course in Eliminados.'
      ))
      const box = { type: 'question' as const, message: w.duplicate(existing.title), detail: detail.join('\n\n'), buttons: [w.keepBoth, w.replace, w.cancel], defaultId: 0, cancelId: 2, noLink: true }
      const r = win ? await dialog.showMessageBox(win, box) : await dialog.showMessageBox(box)
      return (['keepBoth', 'replace', 'cancel'] as const)[r.response] ?? 'cancel'
    }
    try {
      const id = await guardAsync(() => getLibrary().importPack(file, { onDuplicate: given ? () => given : ask }))
      return { id }
    } catch (err) {
      if (err instanceof ImportCancelled) return null
      throw err
    }
  })

  const notes = new CourseNotes()
  function desktopNote(args: { id: string; title?: string; expected?: string }, ctx: RpcContext) {
    if (ctx.remote) throw invalidArgs('Desktop only')
    const store = requireStore(packIdArg(args))
    const view = notes.view(store, args.title)
    if ('expected' in args && args.expected !== view.text) throw invalidArgs('笔记已变化 / Note changed')
    return { store, view }
  }
  const home = app.getPath('userData')
  const config = join(process.env.STUDYDESK_SYNC_CONFIG || join(app.getPath('appData'), 'StudyDesk-Sync'),
    createHash('sha256').update(home).digest('hex') + '.json')
  const bindings = new Map<string, Binding>()
  const mirrors = new Map<string, NoteFolder>()
  const editing = new Map<string, number>()
  try {
    if (existsSync(config)) {
      for (const [id, state] of JSON.parse(readFileSync(config, 'utf8')) as [string, Binding][]) bindings.set(id, state)
    }
  } catch { bindings.clear() }
  function saveBindings() {
    mkdirSync(join(config, '..'), { recursive: true })
    writeFileAtomic(config, JSON.stringify([...bindings]), 0o600)
  }
  function mirrorFor(store: PackStore) {
    const state = bindings.get(store.id)
    if (!state || state.course !== folderIdentity(store.directory)) throw Error('课程目录已变化 / Course changed')
    const mirror = mirrors.get(store.id) ?? new NoteFolder(state.path, home, state)
    mirrors.set(store.id, mirror)
    return mirror
  }
  function syncFolder(store: PackStore) {
    const mirror = mirrorFor(store)
    const result = mirror.sync(store, notes)
    const next = mirror.binding(store)
    if (JSON.stringify(next) !== JSON.stringify(bindings.get(store.id))) {
      bindings.set(store.id, next)
      saveBindings()
    }
    return result
  }
  const worker = setInterval(() => {
    for (const id of bindings.keys()) {
      if ((editing.get(id) ?? 0) > Date.now()) continue
      try { syncFolder(requireStore(id)) } catch { /* Offline folders are retried and reported when the editor opens. */ }
    }
  }, 5000)
  worker.unref()
  app.once('will-quit', () => clearInterval(worker))
  handle('notes.folder', async (args, ctx) => {
    const { store } = desktopNote(args, ctx)
    const key = store.id
    if (args.action === 'disconnect') {
      mirrors.delete(key)
      bindings.delete(key)
      saveBindings()
      return null
    }
    if (args.action === 'editing') { editing.set(key, Date.now() + 12000); return null }
    if (args.action === 'connect') {
      const pick = await dialog.showOpenDialog({ properties: ['openDirectory', 'createDirectory'] })
      if (pick.canceled || !pick.filePaths[0]) return null
      const mirror = new NoteFolder(pick.filePaths[0], home)
      bindings.set(key, mirror.binding(store))
      mirrors.set(key, mirror)
      saveBindings()
    } else if (args.action !== 'sync') throw invalidArgs('Invalid action')
    return bindings.has(key) ? syncFolder(store) : null
  })
  handle('notes.versions', (args, ctx) => {
    const { store } = desktopNote(args, ctx)
    return mirrorFor(store).versions(args.title)
  })
  handle('notes.snapshot', (args, ctx) => {
    const { store } = desktopNote(args, ctx)
    return mirrorFor(store).read(args.title, args.version)
  })
  handle('notes.merge', (args, ctx) => {
    const { store } = desktopNote(args, ctx)
    mirrorFor(store).resolve(store, notes, args.title, args.expected, args.disk, args.text)
    return syncFolder(store)
  })
  handle('notes.knowledge', (args, ctx) => {
    if (ctx.remote || typeof args?.query !== 'string' || args.query.length > 160) throw invalidArgs('Invalid search')
    const skipped: string[] = []
    const rows = getLibrary().listPacks().flatMap(course => {
      try { return notes.entries(requireStore(course.id), course.title) }
      catch { skipped.push(course.title); return [] }
    })
    const result = knowledge(rows, args.query, skipped)
    const words = args.query.trim().toLowerCase().split(/\s+/)
    if (!args.query.trim()) return result
    const records: NonNullable<typeof result.records> = []
    for (const course of getLibrary().listPacks()) {
      const add = (kind: 'tutor' | 'mistake', title: string, text: string) => {
        const haystack = [course.title, title, text].join(' ').toLowerCase()
        if (words.every(word => haystack.includes(word))) records.push({ kind, title, course: course.title, text })
      }
      try {
        const store = requireStore(course.id)
        for (const m of store.loadProgress().mistakes) {
          let question = ''
          try {
            const exercise = store.loadSkill(m.skill).exercises.find(e => e.id === m.exerciseID)
            if (exercise) question = textOf(exercise.prompt)
          } catch { /* Retain the recorded answer for removed exercises. */ }
          add('mistake', question || m.exerciseID, [m.lastInput, m.why].filter(Boolean).join('\n'))
        }
        for (const thread of courseTranscripts(store.directory)) {
          for (const message of thread.messages) add('tutor', thread.title, message.text)
        }
      } catch { skipped.push(course.title) }
    }
    result.records = records.slice(0, 50)
    return result
  })
  handle('notes.view', (args, ctx) => notes.workspace(desktopNote(args, ctx).store, args.title))
  handle('notes.file', async (args, ctx) => {
    const { store, view } = desktopNote(args, ctx)
    const scope = !args.title || args.title === 'Home' ? store.id : store.id + '\0' + args.title
    const filters = [{ name: 'Markdown', extensions: ['md'] }]
    if (args.action === 'export') {
      const pick = await dialog.showSaveDialog({ defaultPath: 'StudyDesk-note.md', filters })
      if (pick.canceled || !pick.filePath) return null
      exportNote(pick.filePath, scope, view.text)
      return { text: view.text, tracked: true }
    }
    if (args.action !== 'import') throw invalidArgs('Invalid action')
    const pick = await dialog.showOpenDialog({ properties: ['openFile'], filters })
    if (pick.canceled || !pick.filePaths[0]) return null
    return readNote(pick.filePaths[0], scope, view.text)
  })
  handle('notes.suggest', async (args, ctx) => {
    const { view } = desktopNote(args, ctx)
    return suggestNote(app.getPath('userData'), args.plugin, view.text)
  })
  handle('notes.change', (args, ctx) => {
    const { store } = desktopNote(args, ctx)
    if (bindings.has(store.id)) {
      try { mirrorFor(store).preserveDiverged(args.title ?? 'Home', args.expected) }
      catch { /* Keep local editing available when the external drive is offline. */ }
    }
    if (args.action === 'undo') return notes.change(store, args.expected, undefined, args.title)
    if (args.action !== 'apply' || typeof args.text !== 'string') throw invalidArgs('Invalid note')
    return notes.change(store, args.expected, args.text, args.title)
  })

  handle('progress.get', (args) => requireStore(packIdArg(args)).loadProgress())

  handle('progress.save', (args) => {
    const store = requireStore(packIdArg(args))
    const progress = progressArg((args as { progress?: unknown } | undefined)?.progress)
    guard(() => store.updateProgress(latest => {
      preserveNote(latest, progress)
      Object.assign(latest, progress)
    }))
  })

  handle('history.list', (args) => {
    const history = getLibrary().history
    if (!history) return []
    const courseID = args === undefined || args === null ? undefined : optionalId(args, 'courseId')
    const rawLimit = args === undefined || args === null ? undefined : optionalNumber(args, 'limit')
    const limit = Math.min(Math.max(Math.round(rawLimit ?? 50), 1), 200)
    return history.groups({ courseID, limit }).map((g): ChangeGroupSummary => ({ ...g, lines: history.describe(g) }))
  })

  handle('history.plan', (args) => {
    const history = requireHistory()
    const { groupId, options } = undoArgs(args)
    return guard(() => history.plan(groupId, options))
  })

  handle('history.undo', (args) => {
    const history = requireHistory()
    const { groupId, options } = undoArgs(args)
    const result = guard(() => history.undo(groupId, options))
    // deshacer escribe directamente en los archivos: avisar de los cursos tocados
    const courses = new Set<string>()
    for (const g of [groupId, result.undoGroupID]) {
      const group = history.group(g)
      if (group) for (const c of groupCourseIDs(group)) courses.add(c)
    }
    for (const c of courses) notifyCourseChanged(c)
    return result
  })
}

// MARK: Argumentos

/** «x» no es válido / “x” isn’t valid. */
function notValid(key: string): string {
  return tr(`«${key}» no es válido`, uiTemplate`“${key}” isn’t valid`)
}

function field(args: unknown, key: string): unknown {
  if (typeof args !== 'object' || args === null || Array.isArray(args)) throw invalidArgs(tr('Argumentos no válidos', 'Invalid arguments'))
  return (args as Record<string, unknown>)[key]
}

/** Un id que se usa como nombre de carpeta o de archivo: texto corto y sin rutas. */
function idField(args: unknown, key: string): ItemID {
  const v = field(args, key)
  if (typeof v !== 'string' || v.length > 200 || !SafePath.isComponent(v)) throw invalidArgs(notValid(key))
  return v
}

const packIdArg = (args: unknown): ItemID => idField(args, 'id')

function optionalId(args: unknown, key: string): ItemID | undefined {
  return field(args, key) === undefined ? undefined : idField(args, key)
}

function optionalString(args: unknown, key: string): string | undefined {
  if (args === undefined || args === null) return undefined
  const v = field(args, key)
  if (v === undefined) return undefined
  if (typeof v !== 'string' || v.length > 4096) throw invalidArgs(notValid(key))
  return v
}

function optionalBool(args: unknown, key: string): boolean | undefined {
  const v = field(args, key)
  if (v === undefined) return undefined
  if (typeof v !== 'boolean') throw invalidArgs(notValid(key))
  return v
}

function optionalNumber(args: unknown, key: string): number | undefined {
  const v = field(args, key)
  if (v === undefined) return undefined
  if (typeof v !== 'number' || !Number.isFinite(v)) throw invalidArgs(notValid(key))
  return v
}

function undoArgs(args: unknown): { groupId: string; options: UndoOptions } {
  const groupId = field(args, 'groupId')
  if (typeof groupId !== 'string' || !groupId || groupId.length > 300) throw invalidArgs(notValid('groupId'))
  const options: UndoOptions = {}
  const includeLater = optionalBool(args, 'includeLater'), keepLaterEdits = optionalBool(args, 'keepLaterEdits')
  if (includeLater !== undefined) options.includeLater = includeLater
  if (keepLaterEdits !== undefined) options.keepLaterEdits = keepLaterEdits
  return { groupId, options }
}

/** El progreso que manda la interfaz pasa por el mismo decodificador tolerante que `progress.json` (acota y completa). */
function progressArg(raw: unknown): StudyProgress {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw invalidArgs(tr('Progreso no válido', 'Invalid progress'))
  try {
    return decodeProgress(parseJSON(stringifyJSON(encodeProgress(raw as StudyProgress), { pretty: false })))
  } catch {
    throw invalidArgs(tr('Progreso no válido', 'Invalid progress'))
  }
}

// MARK: Ayudas

function requireStore(id: ItemID): PackStore {
  const store = getLibrary().openPack(id)
  if (!store) throw new AulaError('not_found', tr('Ese curso no existe', 'That course doesn’t exist'))
  return store
}

function requireHistory(): NonNullable<ReturnType<typeof getLibrary>['history']> {
  const history = getLibrary().history
  if (!history) throw new AulaError('not_found', tr('No hay historial de cambios', 'There’s no change history'))
  return history
}

/** Los errores del almacén llegan a la interfaz con su código estable. */
function toAulaError(err: unknown): unknown {
  if (err instanceof AulaError) return err
  if (err instanceof LibraryError || err instanceof PackZipError) return new AulaError(err.code, err.message)
  if (err instanceof HistoryError) return new AulaError(`history_${err.code}`, err.message, err.details)
  if (err instanceof LockTimeoutError) return new AulaError('busy', tr('El curso está ocupado por otro proceso. Vuelve a intentarlo.', 'The course is busy with another process. Try again.'))
  if (err instanceof Error && err.name === 'SchemaError') return new AulaError('invalid_pack', err.message)
  return err
}

function guard<T>(fn: () => T): T {
  try {
    return fn()
  } catch (err) {
    throw toAulaError(err)
  }
}

async function guardAsync<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn()
  } catch (err) {
    throw toAulaError(err)
  }
}

function windowOf(ctx: RpcContext): BrowserWindow | null {
  return BrowserWindow.fromWebContents(ctx.sender)
}

/** Nombre de archivo a partir del título del curso (sin caracteres que los sistemas no admiten). */
function safeFileName(title: string): string {
  return Array.from(title.replace(/[\\/:*?"<>|\p{Cc}]+/gu, ' ').replace(/\s+/g, ' ').trim()).slice(0, 80).join('')
}

function localFileTimestamp(date: Date): string {
  const two = (value: number) => String(value).padStart(2, '0')
  const day = [date.getFullYear(), two(date.getMonth() + 1), two(date.getDate())].join('-')
  const time = [date.getHours(), date.getMinutes(), date.getSeconds()].map(two).join('-')
  return `${day} ${time}`
}

/** Textos de los diálogos del sistema (el proceso principal no usa i18next: el idioma de la interfaz). */
function words(): {
  backupTitle: string; backupLabel: string; courseOnly: string
  exportTitle: string; importTitle: string; packFilter: string; duplicate: (t: string) => string; duplicateDetail: (incomingHasProgress: boolean) => string
  keepBoth: string; replace: string; cancel: string
} {
  return uiLanguage() === 'es'
    ? {
        backupTitle: 'Guardar curso y progreso', backupLabel: 'Copia con progreso', courseOnly: 'Solo curso',
        exportTitle: 'Exportar curso', importTitle: 'Importar curso', packFilter: 'Curso de Aula',
        duplicate: (t) => `«${t}» ya está en Aula`,
        duplicateDetail: (hasProgress) => hasProgress
          ? 'Sustituir restaura los errores y el calendario de repaso del archivo. El curso anterior se guarda en Eliminados. Conservar los dos importa una copia independiente.'
          : 'Sustituir actualiza el curso y conserva tus errores y tu calendario de repaso actuales. El curso anterior se guarda en Eliminados. Conservar los dos importa una copia independiente.',
        keepBoth: 'Conservar los dos', replace: 'Sustituir', cancel: 'Cancelar'
      }
    : {
        backupTitle: 'Back up course and progress', backupLabel: 'Progress backup', courseOnly: 'Course only',
        exportTitle: 'Export course', importTitle: 'Import course', packFilter: 'Aula course',
        duplicate: (t) => `“${t}” is already in Aula`,
        duplicateDetail: (hasProgress) => hasProgress
          ? 'Replace restores the mistakes and review schedule from this file. Your previous course is saved in Eliminados. Keep both imports a separate copy.'
          : 'Replace updates the course and keeps your current mistakes and review schedule. Your previous course is saved in Eliminados. Keep both imports a separate copy.',
        keepBoth: 'Keep both', replace: 'Replace', cancel: 'Cancel'
      }
}

function duplicateChoiceArg(args: unknown): DuplicateChoice | undefined {
  const v = typeof args === 'object' && args !== null ? (args as { ifDuplicate?: unknown }).ifDuplicate : undefined
  if (v === undefined) return undefined
  if (v === 'keepBoth' || v === 'replace' || v === 'cancel') return v
  throw invalidArgs(tr('Opción no válida', 'Invalid option'))
}
