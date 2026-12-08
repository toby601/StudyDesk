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
export function noteText(progress: StudyProgress) {
  return check(progress.notes[key] ?? '')
}

// A regular study session may still have a pre-edit copy of the entire progress object.
export function preserveNote(latest: StudyProgress, incoming: StudyProgress) {
  if (Object.hasOwn(latest.notes, key)) incoming.notes[key] = latest.notes[key]
  else delete incoming.notes[key]
}

export function exportNote(file: string, id: string, text: string) {
  if (!/\.md$/i.test(file)) throw Error('Expected .md')
  const header = '<!-- studydesk-note:v1 ' + hash(id) + ' ' + hash(check(text)) + ' -->\n'
  writeFileSync(file, header + text, { flag: 'wx', mode: 0o600 })
}

export function readNote(file: string, id: string, current: string) {
  const before = lstatSync(file)
  if (!/\.md$/i.test(file) || !before.isFile() || before.nlink !== 1) throw Error('Invalid Markdown file')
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
  view(store: PackStore) {
    const text = noteText(store.loadProgress())
    return { text, undo: this.last.get(store.directory)?.after === text }
  }
  change(store: PackStore, expected: string, next?: string) {
    const previous = this.last.get(store.directory)
    if (next === undefined && (!previous || previous.after !== expected)) throw Error(conflict)
    const text = check(next === undefined ? previous!.before : next)
    if (text === expected) throw Error('笔记没有变化 / No changes')
    store.updateProgress(progress => {
      if (noteText(progress) !== expected) throw Error(conflict)
      // Never mutate a shared cached notes map before the atomic write succeeds.
      progress.notes = { ...progress.notes }
      if (text) progress.notes[key] = text
      else delete progress.notes[key]
    })
    this.last.delete(store.directory)
    if (next !== undefined) this.last.set(store.directory, { before: expected, after: text })
    return this.view(store)
  }
}
