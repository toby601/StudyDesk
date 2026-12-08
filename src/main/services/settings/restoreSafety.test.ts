import { it, expect } from 'vitest'
import { renameSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { activeLibrary, registerLibrary, backupLibrary, restoreLibrary, chooseLibrary, libraryRoot } from './libraryBackup'
it('restored jobs stay paused, including fallback copies, without changing the original', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'restore-check-'))
  try {
    const base = join(dir, 'desk'), zip = join(dir, 'backup.zip')
    const jobs = join(base, 'Automations')
    mkdirSync(jobs, { recursive: true })
    const data = JSON.stringify({ automations: [{ label: 'test', enabled: true }] })
    writeFileSync(join(jobs, 'automations.json'), data)
    writeFileSync(join(jobs, 'automations.json.bak'), data)
    writeFileSync(join(jobs, 'proactive.json'), JSON.stringify({ enabled: true }))
    await backupLibrary(base, zip, [])
    const dest = join(base + '-libraries', await restoreLibrary(base, zip), 'Automations')
    const get = (name: string) => JSON.parse(readFileSync(join(dest, name), 'utf8'))
    expect(get('automations.json').automations).toEqual([{ label: 'test', enabled: false }])
    expect(get('proactive.json').enabled).toBe(false)
    expect(existsSync(join(dest, 'automations.json.bak'))).toBe(false)
    expect(readFileSync(join(jobs, 'automations.json'), 'utf8')).toBe(data)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

it('keeps the device profile when a library moves and rejects unrelated folders', () => {
  const dir = mkdtempSync(join(tmpdir(), 'desk-folder-'))
  try {
    const base = join(dir, 'local')
    const folder = join(dir, 'notes')
    const moved = join(dir, 'renamed')
    mkdirSync(folder)
    expect(() => registerLibrary(base, folder, false)).toThrow()
    const id = registerLibrary(base, folder, true)
    chooseLibrary(base, id)
    const { profile } = activeLibrary(base)
    expect(() => registerLibrary(base, folder, true)).toThrow()
    renameSync(folder, moved)
    expect(libraryRoot(base)).toBe(base)
    expect(registerLibrary(base, moved, false)).toBe(id)
    expect(activeLibrary(base)).toEqual({ root: moved, profile })
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

it('switches to an independent copy and falls back when disconnected', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'desk-copy-'))
  try {
    const base = join(dir, 'original')
    const folder = join(dir, 'external')
    const archive = join(dir, 'copy.zip')
    const file = join('Packs', 'demo', 'progress.json')
    mkdirSync(join(base, 'Packs', 'demo'), { recursive: true })
    writeFileSync(join(base, file), '{"score":1}')
    writeFileSync(join(base, 'secrets.enc'), 'private')
    await backupLibrary(base, archive, [])
    const id = await restoreLibrary(base, archive, folder)
    chooseLibrary(base, id)
    const copy = libraryRoot(base)
    expect(copy).toBe(join(folder, 'StudyDesk-' + id))
    expect(existsSync(join(copy, 'secrets.enc'))).toBe(false)
    expect(readFileSync(join(copy, file), 'utf8')).toBe('{"score":1}')
    writeFileSync(join(copy, file), '{"score":2}')
    chooseLibrary(base, '')
    expect(readFileSync(join(libraryRoot(base), file), 'utf8')).toBe('{"score":1}')
    chooseLibrary(base, id)
    expect(readFileSync(join(libraryRoot(base), file), 'utf8')).toBe('{"score":2}')
    rmSync(folder, { recursive: true })
    expect(libraryRoot(base)).toBe(base)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
