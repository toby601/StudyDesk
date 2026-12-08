import { expect, it, vi } from 'vitest'
import { mkdtemp, rm, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { stage, studyUpdate } from './studyUpdate'
vi.mock('electron', () => ({ app: {}, shell: {} }))

const signed = { product: 'StudyDesk', platform: 'win32-x64', version: '0.3.0-rc.9',
  sha256: 'fb76d31015cab1a7355ea5ecfce4077352b14e317c6c40ab2512da47c20a75b0',
  signature: 'wI3uKJCLzMZMAjwRZV/reKsOVGj3UhK6vZuS6EiHLO/GjZuHQs7wa4/JwjfkyOdFQt2I/VwhSZroP0Pf6JY3Bw==' }

it('rejects altered metadata, wrong versions, and corrupt installers without keeping a partial file', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'study-update-test-'))
  const signal = new AbortController().signal
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  try {
    fetch.mockResolvedValueOnce(Response.json({ ...signed, sha256: '0'.repeat(64) }))
    await expect(stage(signed.version, dir, signal)).rejects.toThrow('signature')
    fetch.mockResolvedValueOnce(Response.json(signed))
    await expect(stage('0.3.0-rc.10', dir, signal)).rejects.toThrow('Version mismatch')
    fetch.mockResolvedValueOnce(Response.json(signed)).mockResolvedValueOnce(new Response('bad installer'))
    await expect(stage(signed.version, dir, signal)).rejects.toThrow('Installer mismatch')
    expect(await readdir(dir)).toEqual([])
    expect(fetch).toHaveBeenCalledTimes(4)
  } finally {
    vi.unstubAllGlobals()
    await rm(dir, { recursive: true, force: true })
  }
})
it('rejects downgrades, unverified launches and previews on stable', async () => {
  await expect(studyUpdate({action:'install',version:'1.0.0'}, '0.3.0')).rejects.toThrow()
  await expect(studyUpdate({action:'download',version:'1.0.0-rc.1'}, '0.3.0')).rejects.toThrow()
  await expect(studyUpdate({action:'download',version:'0.2.0'}, '0.3.0')).rejects.toThrow()
})
