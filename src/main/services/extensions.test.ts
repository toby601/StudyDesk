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
    for (const patch of [{}, { version: '01.1.0' }, { api: 2, version: '1.0.0' }]) {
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
