import { expect, it } from 'vitest'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { backupLibrary, restoreLibrary } from './libraryBackup'

const marker = process.env.STUDYDESK_QA_MARKER
it.skipIf(!marker)('restores the attempts, mistakes and scheduled cards written by Electron', async () => {
  const home = readFileSync(marker!, 'utf8')
  const root = mkdtempSync(join(tmpdir(),'studydesk-restore-'))
  const zip = join(root,'study.zip')
  const read = (path:string) => JSON.parse(readFileSync(join(path,'Packs','exam-2-math112','progress.json'),'utf8'))
  const before = read(home)
  await backupLibrary(home,zip,[])
  const key = await restoreLibrary(join(root,'base'),zip)
  const restored = read(join(root,'base-libraries',key))
  for (const field of ['attempts','mistakes','cards']) {
    expect(Object.keys(before[field]).length).toBeGreaterThan(0)
    expect(restored[field]).toEqual(before[field])
    expect(read(home)[field]).toEqual(before[field])
  }
})
