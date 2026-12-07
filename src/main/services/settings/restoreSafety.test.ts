import { it, expect } from 'vitest'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { backupLibrary, restoreLibrary } from './libraryBackup'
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
