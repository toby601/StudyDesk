import { createHash } from 'node:crypto'
import { downloadPackage } from './pluginDownload'
import { it, expect } from 'vitest'
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { extensionList, manageExtension, runExtension } from './extensions'

it('isolates scripts, interrupts loops and persists only the enabled plugin state', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sd-js-'))
  try {
    const install = (id: string, script: string) => {
      const file = join(dir, id + '.json')
      writeFileSync(file, JSON.stringify({ api: 1, id, script, events: [], command: id }))
      manageExtension(dir, 'install', id, file)
    }
    const run = (id: string) => runExtension(dir, id, 'command', 'settings').then(result => result.text)
    install('loop', 'while(true) {}')
    install('check', 'return {text: [typeof process,typeof require,typeof fetch,sdk.page,sdk.state.n || 0].join("/"),state:{n:1}}')
    await expect(run('check')).rejects.toThrow()
    manageExtension(dir, 'enable', 'loop')
    manageExtension(dir, 'enable', 'check')
    await expect(run('loop')).rejects.toThrow()
    await expect(run('check')).resolves.toBe('undefined/undefined/undefined//0')
    await expect(run('check')).resolves.toBe('undefined/undefined/undefined//1')
    await expect(runExtension(dir, 'check', 'navigation', 'settings')).rejects.toThrow()
    manageExtension(dir, 'disable', 'check')
    await expect(run('check')).rejects.toThrow()
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

it('limits fields, excludes navigation and clears cached notes on revocation', async () => {
  const root = mkdtempSync(join(tmpdir(), 'scope-'))
  try {
    const dir = join(root, 'Packs', 'course')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'pack.json'), JSON.stringify({ title: 'private', skills: [] }))
    writeFileSync(join(dir, 'progress.json'), JSON.stringify({
      notes: { a: 'memo' }, attempts: [{ input: 'secret', credit: 1 }], cards: { x: {} }
    }))
    const file = join(root, 'plugin.json')
    writeFileSync(file, JSON.stringify({ api: 1, id: 'scope', command: 'test', events: ['navigation'],
      permissions: ['notes', 'attempts', 'reviews'],
      script: 'return {text: JSON.stringify([sdk.courses,sdk.state]),state:sdk.courses}' }))
    manageExtension(root, 'install', 'scope', file)
    manageExtension(root, 'enable', 'scope')
    const run = (event = 'command') => runExtension(root, 'scope', event, 'home').then(result => result.text)
    expect(JSON.parse(await run())[0]).toEqual([])
    expect(() => manageExtension(root, 'grant', 'scope', undefined, 'topics')).toThrow()
    for (const key of ['notes', 'attempts', 'reviews']) manageExtension(root, 'grant', 'scope', undefined, key)
    const data = await run()
    expect(data).toContain('memo')
    expect(data).not.toMatch(/private|secret/)
    expect(JSON.parse(data)[0][0].reviews).toHaveLength(1)
    manageExtension(root, 'revoke', 'scope', undefined, 'notes')
    expect(await run()).not.toContain('memo')
    expect(JSON.parse(await run('navigation'))[0]).toEqual([])
  } finally { rmSync(root, { recursive: true, force: true }) }
})

it('rejects incompatible or duplicate packages and preserves legacy JSON installation', () => {
  const root = mkdtempSync(join(tmpdir(), 'plugin-api-'))
  try {
    const file = join(root, 'demo.sdplugin')
    const legacy = { id: 'demo', command: 'Demo', events: [], api: 1, script: 'return {text:"OK"}' }
    for (const patch of [
      { version: '1.0.0', events: ['navigation', 'navigation'] },
      { version: '1.0.0', events: ['unknown'] },
      { version: '1.0.0', script: '  ' },
      {}, { version: '01.1.0' }, { api: 2, version: '1.0.0' }]) {
      writeFileSync(file, JSON.stringify({ ...legacy, ...patch }))
      expect(() => manageExtension(root, 'install', '', file)).toThrow()
    }
    expect(extensionList(root)).toEqual([])
    writeFileSync(file + '.json', JSON.stringify(legacy))
    manageExtension(root, 'install', '', file + '.json')
    manageExtension(root, 'catalog', 'page-visits')
    expect(() => manageExtension(root, 'catalog', 'page-visits')).toThrow()
    expect(extensionList(root)[1]).toMatchObject({ version: '1.0.0', enabled: false, grants: [] })
  } finally { rmSync(root, { recursive: true, force: true }) }
})

it('guards upgrade, cancellation, rollback, configuration and permissions', () => {
  const root = mkdtempSync(join(tmpdir(), 'upgrade-'))
  try {
    const id = 'study-dashboard-plus'
    manageExtension(root, 'catalog', id)
    manageExtension(root, 'grant', id, undefined, 'notes')
    manageExtension(root, 'enable', id)
    manageExtension(root, 'theme', id, undefined, 'pine')
    const file = join(root, 'next.sdplugin')
    writeFileSync(file, JSON.stringify({ id, version: '1.10.0', api: 1, permissions: ['notes', 'topics'],
      command: 'Next', events: [], script: 'return {text:"OK"}' }))
    const current = () => extensionList(root)[0]
    manageExtension(root, 'update', id, file, undefined, undefined, () => false)
    expect(current()).toMatchObject({ version: '1.0.0', grants: ['notes'], enabled: true })
    manageExtension(root, 'update', id, file, undefined, undefined, () => true)
    expect(current()).toMatchObject({ version: '1.10.0', grants: [], enabled: false, theme: 'pine' })
    expect(() => manageExtension(root, 'update', id, file)).toThrow()
    manageExtension(root, 'rollback', id, undefined, undefined, undefined, () => true)
    expect(current()).toMatchObject({ version: '1.0.0', rollback: '', grants: [], enabled: false })
  } finally { rmSync(root, { recursive: true, force: true }) }
})

it('requires pinned GitHub content with a matching digest and bounded size', async () => {
  const url = 'https://raw.githubusercontent.com/owner/repo/' + 'a'.repeat(40) + '/demo.sdplugin'
  const sha = createHash('sha256').update('demo').digest('hex')
  const request = async () => new Response('demo')
  await expect(downloadPackage(url.replace('/demo.', '/../demo.'), sha, request)).rejects.toThrow()
  await expect(downloadPackage(url, sha, request)).resolves.toBe('demo')
  await expect(downloadPackage(url, '0'.repeat(64), request)).rejects.toThrow('mismatch')
  await expect(downloadPackage(url.replace('githubusercontent.com', 'example.com'), sha, request)).rejects.toThrow()
  await expect(downloadPackage(url, sha, async () => new Response('x'.repeat(65537)))).rejects.toThrow('limit')
})
