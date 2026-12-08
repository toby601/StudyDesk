import { it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, writeFileSync, readFileSync, rmSync, linkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { NoteFolder } from './noteFolder'
import { PackStore } from './store/packStore'
import { CourseNotes, exportNote, readNote, preserveNote, noteText } from './courseNote'
import { manageExtension, suggestNote } from './extensions'
import { ownerVerdict, remoteVerdict } from './remote/policy'

let dir: string
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'sd-note-')) })
afterEach(() => rmSync(dir, { recursive: true, force: true }))

it('checks course and original text, never overwrites an external Markdown file', () => {
  const file = join(dir, '第22讲.md')
  exportNote(file, 'lecture', '中文')
  expect(() => exportNote(file, 'lecture', 'overwrite')).toThrow()
  writeFileSync(file, '\uFEFF' + readFileSync(file, 'utf8').replaceAll('\n', '\r\n') + '\r\nPV = nRT')
  expect(readNote(file, 'lecture', '中文')).toEqual({ text: '中文\nPV = nRT', tracked: true })
  expect(() => readNote(file, 'other', '中文')).toThrow(/Note changed/)
  expect(() => readNote(file, 'lecture', 'edited')).toThrow(/Note changed/)
  writeFileSync(file, '# Notes')
  expect(readNote(file, 'lecture', '')).toEqual({ text: '# Notes', tracked: false })
  writeFileSync(file, '<!-- studydesk-note:invalid -->')
  expect(() => readNote(file, 'lecture', '')).toThrow()
  writeFileSync(file, Buffer.from([255, 255]))
  expect(() => readNote(file, 'lecture', '')).toThrow()
  writeFileSync(file, '字'.repeat(30000))
  expect(() => readNote(file, 'lecture', '')).toThrow()
  writeFileSync(file, 'private')
  linkSync(file, join(dir, 'linked.md'))
  expect(() => readNote(file, 'lecture', '')).toThrow()
})

it('merges only the note, detects stale previews, and undoes without reverting later learning', () => {
  const store = new PackStore('lecture', dir)
  const session = new CourseNotes()
  store.updateProgress(p => { p.notes.other = 'private' })
  const stale = store.loadProgress()
  session.change(store, '', 'one')
  preserveNote(store.loadProgress(), stale)
  expect(noteText(stale)).toBe('one')
  expect(() => session.change(store, '', 'overwrite')).toThrow()
  session.change(store, 'one', 'two')
  store.updateProgress(p => { p.xp = 42; p.notes.other = 'later' })
  session.change(store, 'two')
  expect(store.loadProgress()).toMatchObject({ xp: 42, notes: { other: 'later' } })
  expect(session.view(store)).toEqual({ text: 'one', undo: false })
  expect(() => session.change(store, 'one')).toThrow()
  const other = new CourseNotes()
  session.change(store, 'one', 'three')
  other.change(store, 'three', 'four')
  expect(() => session.change(store, 'three')).toThrow()
  expect(session.view(store).text).toBe('four')
  other.change(store, 'four', '')
  expect(noteText(store.loadProgress())).toBe('')
})

it('discloses only the current text on an explicit invocation and discards plugin state', async () => {
  const file = join(dir, 'test.sdplugin')
  writeFileSync(file, JSON.stringify({ id: 'test', api: 1, version: '1.0.0', noteTransform: true, command: 'demo',
    events: [], script: 'return {note:JSON.stringify([sdk.note,sdk.courses,sdk.state,sdk.page,typeof require]),state:{cached:sdk.note}}' }))
  manageExtension(dir, 'install', '', file)
  await expect(suggestNote(dir, 'test', 'secret')).rejects.toThrow()
  manageExtension(dir, 'enable', 'test')
  expect(JSON.parse(await suggestNote(dir, 'test', 'secret'))).toEqual(['secret', [], {}, '', 'undefined'])
  expect(readFileSync(join(dir, 'extensions-v1.json'), 'utf8')).not.toContain('secret')
  manageExtension(dir, 'disable', 'test')
  await expect(suggestNote(dir, 'test', 'secret')).rejects.toThrow()
})

it('denies note management to remote clients including owners', () => {
  for (const name of ['notes.folder', 'notes.view', 'notes.file', 'notes.change', 'notes.suggest']) {
    expect(ownerVerdict(name)).toBe('deny')
    expect(remoteVerdict(name)).toBe('deny')
  }
})

it('preserves legacy Home, backlinks, independent undo and named notes across stale saves', () => {
  const store = new PackStore('lecture', dir)
  const session = new CourseNotes()
  const stale = store.loadProgress()
  session.change(store, '', '[[温度]]')
  session.change(store, '', 'Kelvin [[Home]]', '温度')
  expect(session.workspace(store, '温度').backlinks).toEqual(['Home'])
  session.change(store, '[[温度]]', 'edited')
  session.change(store, 'Kelvin [[Home]]', 'K', '温度')
  session.change(store, 'edited')
  session.change(store, 'K', undefined, '温度')
  preserveNote(store.loadProgress(), stale)
  expect(noteText(stale, '温度')).toBe('Kelvin [[Home]]')
  expect(new CourseNotes().workspace(new PackStore('lecture', dir))).toMatchObject({
    text: '[[温度]]', titles: ['Home', '温度'], backlinks: ['温度'], undo: false
  })
  session.change(store, 'Kelvin [[Home]]', '', '温度')
  preserveNote(store.loadProgress(), stale)
  expect(noteText(stale, '温度')).toBe('')
  expect(() => session.change(store, '', 'x', '[[bad]]')).toThrow()
  expect(() => session.change(store, '', 'x', ' Home')).toThrow()
})

it('syncs stable changes, keeps conflicts and never propagates a missing file', () => {
  const home = mkdtempSync(join(dir, 'home-'))
  const folder = mkdtempSync(join(dir, 'folder-'))
  const store = new PackStore('lecture', home)
  const notes = new CourseNotes()
  expect(() => new NoteFolder(mkdtempSync(join(home, 'inside-')), home)).toThrow()
  notes.change(store, '', 'original')
  const mirror = new NoteFolder(folder, home)
  const sync = () => mirror.sync(store, notes)
  const file = join(folder, 'Home.md')
  expect(sync().conflicts).toEqual([])
  expect(() => new NoteFolder(folder, home)).toThrow()
  expect(readFileSync(file, 'utf8')).toBe('original')
  notes.change(store, 'original', 'edited')
  sync()
  expect(readFileSync(file, 'utf8')).toBe('edited')
  writeFileSync(file, 'external')
  writeFileSync(join(folder, '温度.md'), 'Kelvin')
  expect(sync().changed).toBe(false)
  expect(sync().changed).toBe(true)
  expect(notes.view(store, '温度').text).toBe('Kelvin')
  notes.change(store, 'external', 'local')
  writeFileSync(file, 'remote')
  expect(sync().conflicts).toContain('Home')
  expect(notes.view(store).text).toBe('local')
  expect(readFileSync(file, 'utf8')).toBe('remote')
  rmSync(file)
  expect(sync().conflicts).toContain('Home')
  expect(notes.view(store).text).toBe('local')
  linkSync(join(folder, '温度.md'), join(folder, 'alias.md'))
  expect(sync().conflicts).toContain('alias')
})
