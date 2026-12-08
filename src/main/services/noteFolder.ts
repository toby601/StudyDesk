import { lstatSync, realpathSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { join, relative, isAbsolute, sep } from 'node:path'
import { createHash, randomUUID } from 'node:crypto'
import { CourseNotes, noteText, readNote } from './courseNote'
import type { PackStore } from './store/packStore'

const digest = (text: string) => createHash('sha256').update(text).digest('hex')
export interface Binding { path: string; root: string; course: string; hashes: [string, string][] }
export function folderIdentity(path: string) {
  const stat = lstatSync(path, { bigint: true })
  if (!stat.isDirectory()) throw Error('Invalid folder')
  return [realpathSync(path), stat.dev, stat.ino, stat.birthtimeNs].join(':')
}

function valid(name: string) {
  return name.length > 0 && name.length <= 80 && name === name.trim() &&
    !/[<>:"/\\|?*\[\]\x00-\x1f]|^\.|\.$/.test(name) && !/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(name)
}

// Only an explicitly picked empty directory can become a mirror. Never follow a replaced root.
export class NoteFolder {
  private readonly base = new Map<string, string>()
  private readonly pending = new Map<string, string>()
  private readonly root: import('node:fs').BigIntStats
  constructor(readonly path: string, home: string, saved?: Binding) {
    this.root = lstatSync(path, { bigint: true })
    const rel = relative(realpathSync(home), realpathSync(path))
    if (!this.root.isDirectory() || !(rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) || (saved ? saved.root !== folderIdentity(path) : readdirSync(path).length))
      throw Error('请选择资料库外的空文件夹 / Choose an empty folder outside the library')
    if (saved) for (const [name, hash] of saved.hashes) this.base.set(name, hash)
  }

  binding(store: PackStore): Binding {
    this.check()
    return { path: this.path, root: folderIdentity(this.path), course: folderIdentity(store.directory), hashes: [...this.base] }
  }

  private check() {
    const stat = lstatSync(this.path, { bigint: true })
    if (!stat.isDirectory() || stat.dev !== this.root.dev || stat.ino !== this.root.ino) throw Error('Folder changed')
  }

  versions(title: string) {
    this.check()
    if (!valid(title)) return []
    return readdirSync(this.path).filter(f => f.startsWith(title + '.') && /^[a-f0-9-]{36}\.bak$/.test(f.slice(title.length + 1)))
      .map(file => ({ file, time: lstatSync(join(this.path, file)).ctimeMs }))
      .sort((a, b) => b.time - a.time).slice(0, 30)
  }

  read(title: string, version?: string) {
    this.check()
    if (!valid(title) || (version !== undefined && !this.versions(title).some(v => v.file === version))) throw Error('Invalid version')
    return readNote(join(this.path, version ?? title + '.md'), '', '', version !== undefined).text
  }

  preserveDiverged(title: string, previous: string) {
    if (!previous || !valid(title)) return
    this.check()
    let external: string | undefined
    try { external = this.read(title) } catch { /* A missing or unreadable copy cannot serve as a backup. */ }
    if (external !== previous)
      writeFileSync(join(this.path, title + '.' + randomUUID() + '.bak'), previous, { flag: 'wx', mode: 0o600 })
  }

  resolve(store: PackStore, notes: CourseNotes, title: string, expected: string, disk: string, merged: string) {
    if (!merged || this.read(title) !== disk || notes.view(store, title).text !== expected)
      throw Error('内容已变化，请重新核对 / Review again')
    if (merged !== expected) {
      writeFileSync(join(this.path, title + '.' + randomUUID() + '.bak'), expected, { flag: 'wx', mode: 0o600 })
      notes.change(store, expected, merged, title)
    }
    this.base.set(title, digest(disk))
    return this.sync(store, notes)
  }

  sync(store: PackStore, notes: CourseNotes) {
    this.check()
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
          this.base.set(name, digest(local))
          this.pending.delete(name)
          continue
        }
        if ((disk === undefined ? undefined : digest(disk)) === prior && (local || (name === 'Home' && prior === undefined))) {
          // Retain the exact original, including any concurrent save, before exclusive creation.
          if (disk !== undefined) {
            const backup = join(this.path, name + '.' + randomUUID() + '.bak')
            renameSync(file, backup)
            if (readNote(backup, '', '', true).text !== disk) throw Error('Concurrent save')
          }
          writeFileSync(file, local, { flag: 'wx', mode: 0o600 })
          this.base.set(name, digest(local))
        } else if (disk && digest(local) === (prior ?? digest('')) && (prior !== undefined || !titles.includes(name))) {
          // Wait for two identical observations so partial saves are not immediately imported.
          if (this.pending.get(name) !== disk) { this.pending.set(name, disk); continue }
          if (local) writeFileSync(join(this.path, name + '.' + randomUUID() + '.bak'), local, { flag: 'wx', mode: 0o600 })
          notes.change(store, local, disk, name)
          this.base.set(name, digest(disk))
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
