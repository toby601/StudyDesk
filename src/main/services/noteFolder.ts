import { lstatSync, realpathSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { join, relative, isAbsolute, sep } from 'node:path'
import { randomUUID } from 'node:crypto'
import { CourseNotes, noteText, readNote } from './courseNote'
import type { PackStore } from './store/packStore'

function valid(name: string) {
  return name.length > 0 && name.length <= 80 && name === name.trim() &&
    !/[<>:"/\\|?*\[\]\x00-\x1f]|^\.|\.$/.test(name) && !/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(name)
}

// Only an explicitly picked empty directory can become a mirror. Never follow a replaced root.
export class NoteFolder {
  private readonly base = new Map<string, string>()
  private readonly pending = new Map<string, string>()
  private readonly root: import('node:fs').BigIntStats
  constructor(readonly path: string, home: string) {
    this.root = lstatSync(path, { bigint: true })
    const rel = relative(realpathSync(home), realpathSync(path))
    if (!this.root.isDirectory() || !(rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) || readdirSync(path).length)
      throw Error('请选择资料库外的空文件夹 / Choose an empty folder outside the library')
  }

  sync(store: PackStore, notes: CourseNotes) {
    const stat = lstatSync(this.path, { bigint: true })
    if (!stat.isDirectory() || stat.dev !== this.root.dev || stat.ino !== this.root.ino) throw Error('Folder changed')
    const files = readdirSync(this.path).filter(n => /\.md$/i.test(n))
    if (files.length > 101) throw Error('Too many Markdown files')
    const progress = store.loadProgress()
    const titles = notes.workspace(store).titles
    const names = new Set([...titles, ...this.base.keys(), ...files.map(n => n.slice(0, -3))])
    const folded = new Set<string>()
    const conflicts: string[] = []
    let changed = false
    for (const name of names) {
      const lower = name.toLowerCase()
      if (!valid(name) || folded.has(lower) || files.some(f => f.toLowerCase() === lower + '.md' && f !== name + '.md')) {
        conflicts.push(name)
        continue
      }
      folded.add(lower)
      const file = join(this.path, name + '.md')
      const local = noteText(progress, name)
      const prior = this.base.get(name)
      try {
        const disk = files.includes(name + '.md') ? readNote(file, '', '').text : undefined
        if (disk === local) {
          this.base.set(name, local)
          this.pending.delete(name)
          continue
        }
        if (disk === prior && (local || (name === 'Home' && prior === undefined))) {
          // Retain the exact original, including any concurrent save, before exclusive creation.
          if (disk !== undefined) {
            const backup = join(this.path, name + '.' + randomUUID() + '.bak')
            renameSync(file, backup)
            if (readNote(backup, '', '', true).text !== disk) throw Error('Concurrent save')
          }
          writeFileSync(file, local, { flag: 'wx', mode: 0o600 })
          this.base.set(name, local)
        } else if (disk && local === (prior ?? '') && (prior !== undefined || !titles.includes(name))) {
          // Wait for two identical observations so partial saves are not immediately imported.
          if (this.pending.get(name) !== disk) { this.pending.set(name, disk); continue }
          notes.change(store, local, disk, name)
          this.base.set(name, disk)
          changed = true
        } else if (disk !== undefined || prior !== undefined) conflicts.push(name)
        this.pending.delete(name)
      } catch {
        this.pending.delete(name)
        conflicts.push(name)
      }
    }
    return { path: this.path, conflicts, changed }
  }
}
