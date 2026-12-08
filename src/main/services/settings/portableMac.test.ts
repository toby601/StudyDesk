import { it, expect } from 'vitest'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { setDataRoot } from '../paths'
import { backupLibrary, restoreLibrary } from './libraryBackup'

const mode = process.env.STUDYDESK_TRANSFER_TEST
it.skipIf(!mode)('moves an isolated bilingual library between Windows and macOS', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'sd-transfer-'))
  const base = join(tmp, 'base')
  const id = 'a'.repeat(32)
  const file = '讲义 22.txt'
  const note = 'Packs/physics/笔记 22.md'
  const progress = 'Packs/physics/progress.json'
  const attachment = 'DraftAttachments/' + id + '/' + file
  const content = 'Ideal Gas Law — 理想气体\nPV = nRT\n'
  const state = { attempts: [{ correct: false }], mistakes: ['q22'], cards: { q22: { due: '2026-12-10T23:30:00Z' } } }
  const draft = { text: 'Why? 请解释原因', mentions: [], reattach: [], snapshots: ['studydesk-draft://' + id + '/' + file] }
  const entries = [['studydesk.composer.v1:physics', JSON.stringify(draft)], ['tutor.active.physics', 'thread-22']]
  const win = resolve('tests/fixtures/sd-windows.zip')
  const mac = resolve('sd-mac.zip')
  let home = join(tmp, 'StudyDesk')
  const put = (name: string, value: string) => {
    const path = join(home, name)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, value)
  }
  const read = (name: string) => readFileSync(join(home, name), 'utf8')
  if (mode === 'create') {
    expect(process.platform).toBe('win32')
    setDataRoot(home)
    put(note, content)
    put(attachment, content)
    put(progress, JSON.stringify(state))
    put('secrets.json', 'SYNTHETIC_ONLY')
    put('settings.json', JSON.stringify({ version: 2, general: { language: 'zh' }, ai: { providers: [{ id: 'demo', model: 'demo-model', reasoning: 'high', headers: { Authorization: 'SYNTHETIC_ONLY' } }] } }))
    put('Automations/automations.json', JSON.stringify({ automations: [{ enabled: true }] }))
    mkdirSync(dirname(win), { recursive: true })
    await backupLibrary(home, win, entries)
  }
  const returning = mode === 'return'
  expect(process.platform).toBe(mode === 'mac' ? 'darwin' : 'win32')
  const key = await restoreLibrary(base, returning ? mac : win)
  home = join(base + '-libraries', key)
  setDataRoot(home)
  expect(read(note)).toBe(content + (returning ? 'Mac 已复习\n' : ''))
  expect(read(attachment)).toBe(content)
  expect(JSON.parse(read(progress))).toEqual(state)
  expect(JSON.parse(read('draft-restore.json'))).toEqual(entries)
  expect(existsSync(join(home, 'secrets.json'))).toBe(false)
  expect(read('settings.json')).not.toContain('SYNTHETIC_ONLY')
  expect(JSON.parse(read('settings.json')).ai.providers[0]).toEqual({ id: 'demo', model: 'demo-model', reasoning: 'high' })
  expect(JSON.parse(read('Automations/automations.json')).automations[0].enabled).toBe(false)
  if (mode === 'mac') {
    put(note, content + 'Mac 已复习\n')
    await backupLibrary(home, mac, JSON.parse(read('draft-restore.json')))
  }
})
