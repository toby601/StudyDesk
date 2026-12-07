import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setDataRoot } from './paths'
import { userFiles } from './userFiles'
import { draftPath, releaseDraftFile, releaseProcessedDraft, snapshotDraftFile } from './draftAttachments'

let dir: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'study-draft-'))
  setDataRoot(join(dir, 'profile'))
})
afterEach(() => { userFiles.clear(); rmSync(dir, { recursive: true, force: true }) })

describe('managed draft files', () => {
  it('requires a grant and keeps distinct snapshots across changes and restarts', () => {
    const source = join(dir, '第22讲.txt')
    writeFileSync(source, 'Cedar')
    expect(() => snapshotDraftFile(source)).toThrow()
    expect(userFiles.grant(source)).toBe(true)
    const a = snapshotDraftFile(source)
    writeFileSync(source, 'Amber')
    const b = snapshotDraftFile(source)
    userFiles.clear()
    rmSync(source)
    expect(readFileSync(draftPath(a), 'utf8')).toBe('Cedar')
    expect(readFileSync(draftPath(b), 'utf8')).toBe('Amber')
    const path = draftPath(a)
    releaseProcessedDraft(path)
    expect(existsSync(path)).toBe(false)
    expect(() => draftPath(a)).toThrow()
    expect(existsSync(draftPath(b))).toBe(true)
    releaseDraftFile(b)
    expect(() => draftPath(b)).toThrow()
  })
  it('rejects arbitrary paths, traversal and alternate streams', () => {
    const source = join(dir, 'file.txt')
    writeFileSync(source, 'keep')
    for (const token of [source, 'studydesk-draft://../file.txt', ...['..','file.txt:alt','../x','C:abc','CON.txt'].map(n => 'studydesk-draft://' + 'a'.repeat(32) + '/' + n)]) {
      expect(() => draftPath(token)).toThrow()
      releaseDraftFile(token)
    }
    expect(readFileSync(source, 'utf8')).toBe('keep')
  })
})
