// Biblioteca de cursos (port de Library en StudyModel/Store.swift): lista, crea, abre, borra, exporta e importa cursos.
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isJSONObject, parseJSON } from '@engine/base/json'
import type { ArchivedCourseVersion } from '@shared/ipc/courses'
import { IDs } from '@engine/base/ids'
import { readyTopicCount, writtenTopicCount } from '@engine/study/topics'
import { decodePack, decodeProgress, encodePack, packHasExam, type ItemID, type Pack, type PackSummary } from '@shared/schema'
import { tr } from '@shared/ai/i18n'
import { renameOver } from '../fs'
import { ChangeHistory } from './history/changeHistory'
import { readJSONFile, writeJSONFile } from './jsonFile'
import { copyTree, IMPORTED_MARK, PackStore, type PackWriteKind } from './packStore'
import { extractZip, zipDirectory } from './packZip'
import { planAnnotations, type AnnotationTransfer } from './annotationTransfer'
import { archivedTranscripts, courseTranscripts, TRANSCRIPT_FILE } from './transcripts'
import { SafePath } from './safePath'

export interface LibraryOptions {
  /** ¿Se apuntan en `History/` los cambios que hace Aula en estos cursos? (false en almacenes internos, p. ej. adjuntos). */
  recordsHistory?: boolean
}

export interface ExportOptions {
  /** Incluir el progreso personal (y notas, subrayados y documentos). Por defecto, no. */
  includeProgress?: boolean
  includeTutorTranscripts?: boolean
}

/** Carpetas del curso con lo personal del estudiante: no se exportan sin el progreso. */
export const PERSONAL_FOLDERS = ['notes', 'annotations', 'documents'] as const

/** Nombres que nunca salen del equipo (claves y secretos), estén donde estén. */
const SECRET_NAME = /^(secrets?(\..*)?|.*\.(pem|key|p12|enc))$/i

/** Qué hacer si el curso que se importa ya está (J2-24): conservar los dos (el nuevo con «(2)»), sustituirlo o no importar. */
export type DuplicateChoice = 'keepBoth' | 'replace' | 'cancel'

export interface ImportOptions {
  /** Se pregunta solo si ya hay un curso igual (mismo id de origen, o mismo título y mismos temas). Sin ella: conservar los dos. */
  onDuplicate?: (existing: { id: ItemID; title: string }, incomingHasProgress: boolean, unmatchedAnnotations: boolean) => DuplicateChoice | Promise<DuplicateChoice>
}

/** El estudiante decidió no importar (el curso ya estaba). */
export class ImportCancelled extends Error {
  constructor() {
    super(tr('Importación cancelada', 'Import cancelled'))
    this.name = 'AbortError'
  }
}

export class LibraryError extends Error {
  constructor(readonly code: 'not_found' | 'invalid_pack' | 'invalid_args', message: string) {
    super(message)
    this.name = 'LibraryError'
  }
}

export class Library {
  readonly root: string
  readonly recordsHistory: boolean
  /** Se llama tras cada escritura de un curso desde este proceso (`kind`: 'pack' o 'progress'). */
  onPackWrite?: (packId: ItemID, kind: PackWriteKind) => void

  constructor(root: string, opts: LibraryOptions = {}) {
    this.root = root
    this.recordsHistory = opts.recordsHistory ?? true
    mkdirSync(this.packsDirectory, { recursive: true })
  }

  get packsDirectory(): string { return join(this.root, 'Packs') }

  /** El historial de cambios de Aula de esta carpeta (undefined si no se apunta). */
  get history(): ChangeHistory | undefined {
    return this.recordsHistory ? ChangeHistory.at(this.root) : undefined
  }

  packDirectory(id: ItemID): string {
    return join(this.packsDirectory, SafePath.component(id))
  }

  packIDs(): ItemID[] {
    let names: string[]
    try { names = readdirSync(this.packsDirectory) } catch { return [] }
    return names.filter((n) => !n.startsWith('.') && existsSync(join(this.packsDirectory, n, 'pack.json'))).sort()
  }

  /** Los cursos que se pueden leer, del actualizado más recientemente al más antiguo. */
  listPacks(): PackSummary[] {
    const out: PackSummary[] = []
    for (const id of this.packIDs()) {
      const store = this.openPack(id)
      if (!store) continue
      let p: Pack
      try { p = store.loadPack() } catch { continue }
      out.push(summarize(p, id))
    }
    return out.sort((a, b) => b.updated.localeCompare(a.updated))
  }

  /** El almacén de un curso, o undefined si no existe (o el id no sirve como nombre de carpeta). */
  openPack(id: ItemID): PackStore | undefined {
    if (!SafePath.isComponent(id)) return undefined
    const dir = this.packDirectory(id)
    if (!existsSync(join(dir, 'pack.json'))) return undefined
    return this.makeStore(id, dir)
  }

  private makeStore(id: ItemID, dir: string): PackStore {
    const s = new PackStore(id, dir, this.history)
    s.onWrite = (packId, kind) => this.onPackWrite?.(packId, kind)
    return s
  }

  /** Crea un curso con un id único derivado del suyo (o del título). */
  createPack(pack: Pack): PackStore {
    const id = IDs.unique(IDs.slug(pack.id === '' ? pack.title : pack.id), this.packIDs())
    const store = this.makeStore(id, this.packDirectory(id))
    store.createLayout()
    store.savePack({ ...pack, id }, { touch: false })
    return store
  }

  /**
   * Quita un curso. Con `trash` (la papelera del sistema, que da Electron) se puede recuperar; si no hay o falla, va a
   * «<datos>/Eliminados/<id>-<fecha>» (tampoco se pierde).
   */
  async deletePack(id: ItemID, trash?: (dir: string) => Promise<void>): Promise<void> {
    if (!SafePath.isComponent(id)) throw new LibraryError('invalid_args', tr('Curso no válido', 'Invalid course'))
    const dir = this.packDirectory(id)
    if (!existsSync(dir)) return
    if (trash) {
      try { await trash(dir); if (!existsSync(dir)) { this.onPackWrite?.(id, 'pack'); return } } catch { /* a «Eliminados» */ }
    }
    const bin = join(this.root, 'Eliminados')
    mkdirSync(bin, { recursive: true })
    renameOver(dir, uniqueTrashPath(bin, id))
    this.onPackWrite?.(id, 'pack')
  }

  /** Exporta el curso a un archivo `.aulapack` (ZIP). Por defecto sin el progreso personal, ni registros ni conversaciones. */
  async exportPack(id: ItemID, destination: string, opts: ExportOptions = {}): Promise<void> {
    const store = this.openPack(id)
    if (!store) throw new LibraryError('not_found', tr('Ese curso no existe', 'That course doesn’t exist'))
    await this.exportDirectory(store.directory, destination, opts.includeProgress ?? false, opts.includeTutorTranscripts ?? false)
  }

  listVersions(id: ItemID): ArchivedCourseVersion[] {
    if (!this.openPack(id)) return []
    const bin = join(this.root, 'Eliminados')
    if (!lstatSync(bin, { throwIfNoEntry: false })?.isDirectory()) return []
    const versions: ArchivedCourseVersion[] = []
    for (const entry of readdirSync(bin, { withFileTypes: true })) {
      if (!entry.isDirectory() || !entry.name.startsWith(id + '-')) continue
      const key = entry.name.slice(id.length + 1)
      const stamp = /^(\d{10})(?:-[a-z0-9]{4})?$/.exec(key)
      if (!stamp) continue
      const manifest = join(bin, entry.name, 'pack.json')
      if (!lstatSync(manifest, { throwIfNoEntry: false })?.isFile()) continue
      try {
        const raw = readJSONFile(manifest)
        if (isJSONObject(raw) && raw.id === id && typeof raw.title === 'string') {
          versions.push({ key, title: raw.title, savedAt: Number(stamp[1]) * 1000 })
        }
      } catch { /* Incomplete archives cannot be opened. */ }
    }
    return versions.sort((a, b) => b.savedAt - a.savedAt || b.key.localeCompare(a.key))
  }

  async openVersion(id: ItemID, key: string): Promise<ItemID> {
    if (!this.listVersions(id).some((version) => version.key === key)) {
      throw new LibraryError('not_found', tr('No se encontró esa versión.', 'That course version could not be found.'))
    }
    const tmp = mkdtempSync(join(tmpdir(), 'aula-version-'))
    try {
      const archive = join(tmp, 'version.aulapack')
      await this.exportDirectory(join(this.root, 'Eliminados', id + '-' + key), archive, true, true)
      return await this.importPack(archive)
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  }

  private async exportDirectory(directory: string, destination: string, includeProgress: boolean, includeTutorTranscripts: boolean): Promise<void> {
    const progress = includeProgress ? readCheckedProgress(directory, 'export') : undefined
    const snapshots: {name:string; bytes:Buffer}[] = []
    if (progress) snapshots.push({name:'progress.json', bytes:progress})
    if (includeProgress && includeTutorTranscripts) {
      const threads = courseTranscripts(directory)
      if (threads.length) snapshots.push({name:TRANSCRIPT_FILE, bytes:Buffer.from(JSON.stringify({version:1, threads}))})
    }
    await zipDirectory(directory, destination, (rel, isDir) => {
      // progress.json is added from the checked snapshot, even if the live file changes during compression.
      if (rel === 'progress.json' || rel.toLowerCase() === TRANSCRIPT_FILE) return false
      const parts = rel.split('/')
      const name = parts[parts.length - 1]
      // cerrojos, temporales y ocultos; claves; registros de la IA y conversaciones
      if (parts.some((p) => p.startsWith('.')) || name.endsWith('.tmp') || SECRET_NAME.test(name)) return false
      if (parts[0] === 'runs' || parts[0] === 'chats') return false
      if (!includeProgress) {
        // el progreso y sus copias («progress.json.damaged-…», y las de antes «progress.damaged-…json»), y lo que el estudiante anotó
        if (parts.length === 1 && !isDir && name.startsWith('progress')) return false
        if ((PERSONAL_FOLDERS as readonly string[]).includes(parts[0])) return false
      }
      return true
    }, snapshots)
  }

  /** Importa un `.aulapack`. Devuelve el id (único) con el que quedó. Si el curso ya estaba, `onDuplicate` decide (J2-24). */
  async importPack(archive: string, opts: ImportOptions = {}): Promise<ItemID> {
    const tmp = join(tmpdir(), `aula-import-${IDs.short()}`)
    mkdirSync(tmp, { recursive: true })
    try {
      await extractZip(archive, tmp)
      const candidates = existsSync(join(tmp, 'pack.json')) ? [tmp] : readdirSync(tmp).sort().map((n) => join(tmp, n)).filter((d) => existsSync(join(d, 'pack.json')))
      const dir = candidates[0]
      if (!dir) throw new LibraryError('invalid_pack', tr('El archivo no contiene un curso de Aula.', 'The file doesn’t contain an Aula course.'))
      const invalid = (): LibraryError => new LibraryError('invalid_pack', tr('El archivo no contiene un curso de Aula válido.', 'The file doesn’t contain a valid Aula course.'))
      let pack: Pack
      let raw: unknown
      try { raw = readJSONFile(join(dir, 'pack.json')) } catch { throw invalid() }
      // un pack.json sin sentido («title»: 5, «skills»: "x») no se importa como un curso llamado «5» (A3-P2-11)
      if (!plausiblePackJSON(raw)) throw invalid()
      try { pack = decodePack(raw) } catch { throw invalid() }
      // ¿ya está? (importar dos veces el mismo archivo creaba copias idénticas: J2-24)
      const incomingHasProgress = readCheckedProgress(dir, 'import') !== undefined
      sanitizeImported(dir, pack)
      archivedTranscripts(dir) // Validate the read-only transcript before replacing any existing course.
      const existing = this.findSame(pack)
      let annotations: AnnotationTransfer | undefined
      let replacing: ItemID | undefined
      if (existing && opts.onDuplicate) {
        if (!incomingHasProgress && PERSONAL_FOLDERS.every((folder) => !existsSync(join(dir, folder)))) {
          const old = this.openPack(existing.id)!
          annotations = await planAnnotations(old.directory, old.loadPack(), dir, pack)
        }
        const choice = await opts.onDuplicate({ id: existing.id, title: existing.title }, incomingHasProgress, annotations?.unmatched ?? false)
        if (choice === 'cancel') throw new ImportCancelled()
        if (choice === 'replace') replacing = existing.id
      }
      if (existing && !replacing) pack.title = this.copyTitle(pack.title)
      const newID = replacing ?? IDs.unique(IDs.slug(pack.id), this.packIDs())
      pack.id = newID
      const dest = this.packDirectory(newID)
      const parked = replacing ? this.setAside(replacing, dir, annotations) : undefined
      try {
        copyTree(dir, dest)
        writeJSONFile(join(dest, 'pack.json'), encodePack(pack))
      } catch (err) {
        // al sustituir, si no se pudo copiar el nuevo, vuelve el de antes
        if (parked) { rmSync(dest, { recursive: true, force: true }); renameOver(parked, dest) }
        throw err
      }
      // ids de ejercicio y de tarjeta repetidos entre habilidades: cada habilidad con los suyos (el progreso los indexa por id)
      try { this.openPack(newID)?.namespaceDuplicateIDs() } catch { /* el curso se importa igual */ }
      // A2-P2-9: viene de fuera; sus lecciones son texto ajeno para la IA (la memoria pide confirmación tras leerlas)
      try { writeFileSync(join(dest, IMPORTED_MARK), new Date().toISOString() + '\n') } catch { /* el curso se importa igual */ }
      this.onPackWrite?.(newID, 'pack')
      return newID
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  }

  /** Un curso que ya es este: el mismo id de origen, o el mismo título con los mismos temas. */
  private findSame(pack: Pack): PackSummary | undefined {
    const skills = (p: Pack): string => p.skills.map((s) => s.id).sort().join('|')
    const want = skills(pack)
    for (const s of this.listPacks()) {
      if (s.id === pack.id) return s
      if (s.title !== pack.title) continue
      try { if (skills(this.openPack(s.id)!.loadPack()) === want) return s } catch { /* ilegible: no cuenta */ }
    }
    return undefined
  }

  /** «Título (2)», «Título (3)»…: el primero que no tenga ya otro curso. */
  private copyTitle(title: string): string {
    const used = new Set(this.listPacks().map((p) => p.title))
    const base = title.replace(/\s\(\d+\)$/, '')
    for (let n = 2; ; n++) if (!used.has(`${base} (${n})`)) return `${base} (${n})`
  }

  /** Sustituir: el curso de antes va a «Eliminados» (se puede recuperar) y, si el archivo no trae progreso, el suyo pasa al nuevo. */
  private setAside(id: ItemID, incoming: string, annotations?: AnnotationTransfer): string | undefined {
    const dir = this.packDirectory(id)
    if (!existsSync(dir)) return undefined
    const bin = join(this.root, 'Eliminados')
    mkdirSync(bin, { recursive: true })
    const parked = uniqueTrashPath(bin, id)
    if (!existsSync(join(incoming, 'progress.json'))) {
      // A course-only export omits every personal folder. A backup can contain notes even before the first exercise.
      if (annotations) {
        for (const folder of PERSONAL_FOLDERS) {
          if (folder === 'annotations') {
            if (annotations.files.length) mkdirSync(join(incoming, folder), { recursive: true })
            for (const file of annotations.files) copyFileSync(join(dir, folder, file), join(incoming, folder, file))
            continue
          }
          const source = join(dir, folder)
          if (lstatSync(source, { throwIfNoEntry: false })?.isDirectory()) copyTree(source, join(incoming, folder))
        }
      }
      if (existsSync(join(dir, 'progress.json'))) copyFileSync(join(dir, 'progress.json'), join(incoming, 'progress.json'))
    }
    if (!existsSync(join(incoming, TRANSCRIPT_FILE))) {
      const threads = courseTranscripts(dir)
      if (threads.length) writeJSONFile(join(incoming, TRANSCRIPT_FILE), {version:1, threads})
    }
    renameOver(dir, parked)
    return parked
  }
}

// Validate before offering Replace or moving the current course. Missing fields in older files are optional.
function readCheckedProgress(dir: string, operation: 'import' | 'export'): Buffer | undefined {
  const file = join(dir, 'progress.json')
  const invalid = () => new LibraryError('invalid_pack', operation === 'export'
    ? tr('No se pudo leer el progreso del curso. No se ha guardado la copia de seguridad.', 'The course progress could not be read. The backup was not saved.')
    : tr(
    'No se pudo leer el progreso de este archivo. Elige otra copia de seguridad.',
    'The study progress in this file could not be read. Choose another backup.'
  ))
  try {
    const stat = lstatSync(file, { throwIfNoEntry: false })
    if (!stat) return undefined
    if (!stat.isFile()) throw invalid()
    const bytes = readFileSync(file)
    const raw = parseJSON(bytes.toString('utf8'))
    if (!isJSONObject(raw)) throw invalid()
    const decoded = decodeProgress(raw)
    for (const key of ['attempts', 'mistakes', 'exams', 'days'] as const) {
      const value = raw[key]
      if (value !== undefined && (!Array.isArray(value) || value.length !== decoded[key].length)) throw invalid()
    }
    for (const key of ['cards', 'skills'] as const) {
      const value = raw[key]
      if (value !== undefined && (!isJSONObject(value) || Object.keys(value).length !== Object.keys(decoded[key]).length)) throw invalid()
    }
    return bytes
  } catch (error) {
    if (error instanceof LibraryError) throw error
    throw invalid()
  }
}

/** Destino único en `Eliminados/`: `<id>-<seg>` normalmente, y con sufijo si se borra dos veces en el mismo segundo. */
function uniqueTrashPath(bin: string, id: ItemID): string {
  const base = join(bin, `${id}-${Math.floor(Date.now() / 1000)}`)
  if (!existsSync(base)) return base
  return `${base}-${IDs.short(4)}`
}

/** ¿Tiene forma de pack.json? Un título de texto y, si hay temas, una lista. */
export function plausiblePackJSON(raw: unknown): boolean {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return false
  const o = raw as Record<string, unknown>
  if (typeof o.title !== 'string' || !o.title.trim()) return false
  return o.skills === undefined || Array.isArray(o.skills)
}

/** Resumen de un curso para la lista. */
export function summarize(p: Pack, id: ItemID = p.id): PackSummary {
  let exercises = 0, cards = 0
  for (const s of p.skills) { exercises += s.counts.exercises + s.counts.templates; cards += s.counts.cards }
  const out: PackSummary = {
    id, title: p.title, subject: p.subject, icon: p.icon, hue: p.hue, updated: p.updated, skillCount: p.skills.length, readyCount: readyTopicCount(p.skills), writtenCount: writtenTopicCount(p.skills),
    exerciseCount: exercises, cardCount: cards, language: p.language, hasExam: packHasExam(p)
  }
  if (p.exam?.date !== undefined) out.examDate = p.exam.date
  if (p.exam?.title !== undefined) out.examTitle = p.exam.title
  if (p.courseCode !== undefined) out.courseCode = p.courseCode
  return out
}

/**
 * Un curso importado viene de fuera: sus ids y nombres de archivo se usan como rutas, así que nada puede salir de su carpeta.
 * Quita los enlaces simbólicos, las conversaciones y los registros de ejecución, los materiales con un id que no sirve como
 * nombre de carpeta y deja cada nombre de archivo en su último componente.
 */
export function sanitizeImported(dir: string, pack: Pack): void {
  const walk = (d: string): void => {
    let names: string[]
    try { names = readdirSync(d) } catch { return }
    for (const n of names) {
      const full = join(d, n)
      const st = lstatSync(full)
      if (st.isSymbolicLink()) rmSync(full, { force: true })
      else if (st.isDirectory()) walk(full)
    }
  }
  walk(dir)
  for (const f of ['chats', 'runs']) rmSync(join(dir, f), { recursive: true, force: true })
  pack.sources = pack.sources.flatMap((s) => {
    if (!SafePath.isComponent(s.id)) return []
    const m = { ...s }
    if (m.filename !== undefined) {
      const last = m.filename.replace(/\\/g, '/').split('/').filter(Boolean).pop() ?? ''
      if (SafePath.isComponent(last)) m.filename = last
      else delete m.filename
    }
    return [m]
  })
}
