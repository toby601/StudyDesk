import { createHash } from 'node:crypto'
import { lstatSync, openSync, fstatSync, readSync, closeSync, writeFileSync } from 'node:fs'
import type { PackStore } from './store/packStore'
import type { StudyProgress } from '@shared/schema'

const key = 'studydesk.markdown.v1'
const limit = 64 * 1024
const hash = (s: string) => createHash('sha256').update(s).digest('hex')
const conflict = '笔记已变化或来自其他课程，请重新打开并核对 / Note changed or belongs to another course'
function check(text: string) {
  if (typeof text !== 'string' || text.includes('\0') || Buffer.byteLength(text) > limit)
    throw Error('仅支持 64 KiB 以内的 UTF-8 笔记 / Expected UTF-8 text up to 64 KiB')
  return text
}
const prefix = key + ':'
const owned = (k: string) => k === key || k.startsWith(prefix)
function noteKey(title = 'Home') {
  if (typeof title !== 'string' || !title || title.length > 80 || title !== title.trim() || /[\[\]\x00-\x1f]/.test(title))
    throw Error('标题须为 1–80 个字符，不能包含方括号 / Invalid note title')
  return title === 'Home' ? key : prefix + title
}
export function noteText(progress: StudyProgress, title?: string) {
  return check(progress.notes[noteKey(title)] ?? '')
}

// A regular study session may still have a pre-edit copy of the entire progress object.
export function preserveNote(latest: StudyProgress, incoming: StudyProgress) {
  const merged = { ...incoming.notes }
  for (const k of Object.keys(merged)) if (owned(k)) delete merged[k]
  for (const [k, text] of Object.entries(latest.notes)) if (owned(k)) merged[k] = text
  incoming.notes = merged
}

export function exportNote(file: string, id: string, text: string) {
  if (!/\.md$/i.test(file)) throw Error('Expected .md')
  const header = '<!-- studydesk-note:v1 ' + hash(id) + ' ' + hash(check(text)) + ' -->\n'
  writeFileSync(file, header + text, { flag: 'wx', mode: 0o600 })
}

export function readNote(file: string, id: string, current: string, backup = false) {
  const before = lstatSync(file)
  if (!(backup ? /\.bak$/ : /\.md$/i).test(file) || !before.isFile() || before.nlink !== 1) throw Error('Invalid Markdown file')
  const fd = openSync(file, 'r')
  try {
    const stat = fstatSync(fd)
    if (!stat.isFile() || stat.nlink !== 1 || stat.size > limit + 200 || stat.ino !== before.ino || stat.dev !== before.dev)
      throw Error('Invalid or oversized Markdown file')
    const bytes = Buffer.alloc(stat.size)
    if (readSync(fd, bytes, 0, bytes.length, 0) !== bytes.length || fstatSync(fd).size !== bytes.length) throw Error(conflict)
    const raw = new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/\r\n?/g, '\n')
    const marker = /^<!-- studydesk-note:v1 ([a-f0-9]{64}) ([a-f0-9]{64}) -->\n/.exec(raw)
    if (!marker) {
      if (raw.includes('<!-- studydesk-note:')) throw Error(conflict)
      return { text: check(raw), tracked: false }
    }
    if (marker[1] !== hash(id) || marker[2] !== hash(current)) throw Error(conflict)
    return { text: check(raw.slice(marker[0].length)), tracked: true }
  } finally { closeSync(fd) }
}

export class CourseNotes {
  private readonly last = new Map<string, { before: string; after: string }>()
  entries(store: PackStore, course: string) {
    const progress = store.loadProgress()
    return ['Home', ...Object.keys(progress.notes).filter(k => k.startsWith(prefix)).map(k => k.slice(prefix.length))]
      .map(title => ({ id: store.id, course, title, text: noteText(progress, title) }))
  }
  workspace(store: PackStore, title = 'Home') {
    const progress = store.loadProgress()
    const titles = ['Home', ...Object.keys(progress.notes).filter(k => k.startsWith(prefix)).map(k => k.slice(prefix.length)).sort()]
    const backlinks = titles.filter(name => name !== title && noteText(progress, name).includes('[[' + title + ']]'))
    return { ...this.view(store, title), titles, backlinks }
  }
  view(store: PackStore, title = 'Home') {
    const text = noteText(store.loadProgress(), title)
    return { text, undo: this.last.get(store.directory + '\0' + noteKey(title))?.after === text }
  }
  change(store: PackStore, expected: string, next?: string, title = 'Home') {
    const target = noteKey(title)
    const identity = store.directory + '\0' + target
    const previous = this.last.get(identity)
    if (next === undefined && (!previous || previous.after !== expected)) throw Error(conflict)
    const text = check(next === undefined ? previous!.before : next)
    if (text === expected) throw Error('笔记没有变化 / No changes')
    store.updateProgress(progress => {
      if (noteText(progress, title) !== expected) throw Error(conflict)
      // Never mutate a shared cached notes map before the atomic write succeeds.
      progress.notes = { ...progress.notes }
      if (text) {
        if (target !== key && !Object.hasOwn(progress.notes, target) &&
            Object.keys(progress.notes).filter(k => k.startsWith(prefix)).length >= 100)
          throw Error('每门课最多 100 篇附加笔记 / Note limit reached')
        progress.notes[target] = text
      } else delete progress.notes[target]
    })
    this.last.delete(identity)
    if (next !== undefined) this.last.set(identity, { before: expected, after: text })
    return this.view(store, title)
  }
}
