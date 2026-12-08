import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import { extensionList, manageExtension, runExtension } from './extensions'

const dirs: string[] = []
function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'plugin-cli-'))
  dirs.push(dir)
  return dir
}
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

function cli(...args: string[]) {
  const r = spawnSync(process.execPath, ['scripts/pack-extension.mjs', ...args], { encoding: 'utf8', timeout: 10000 })
  if (r.error) throw r.error
  return r
}
function json(...args: string[]) {
  const result = cli(...args)
  expect(result.status, result.stderr).toBe(0)
  return JSON.parse(result.stdout)
}

it('previews the same permissions and scores as the installed starter', async () => {
  const dir = fixture()
  const id = 'my-practice'
  const source = join(dir, id)
  const file = source + '.sdplugin'
  expect(cli('--init', source).status).toBe(0)
  expect(cli('--init', source).status).toBe(1)
  const meta = json(source, file)
  expect(meta.sha256).toBe(createHash('sha256').update(readFileSync(file)).digest('hex'))
  expect(cli(source, file).status).toBe(1)
  const preview = json('--preview', file, 'attempts')
  expect(preview.granted.rows).toEqual([{ label: '课程 1', value: '2 次作答', percent: 75 }])
  expect(cli('--preview', file, 'notes').status).toBe(1)
  const pack = join(dir, 'Packs', 'test')
  mkdirSync(pack, { recursive: true })
  writeFileSync(join(pack, 'pack.json'), JSON.stringify({ title: 'Lecture 22 · Ideal Gas Law', skills: [] }))
  writeFileSync(join(pack, 'progress.json'), JSON.stringify({ attempts: [{ credit: 1 }, { credit: 0.5 }] }))
  manageExtension(dir, 'install', '', file)
  expect(extensionList(dir)[0]).toMatchObject({ enabled: false, grants: [] })
  manageExtension(dir, 'enable', id)
  const run = () => runExtension(dir, id, 'command', 'study')
  expect(await run()).toEqual(preview.restricted)
  manageExtension(dir, 'grant', id, undefined, 'attempts')
  expect(await run()).toEqual(preview.granted)
  manageExtension(dir, 'grant', id, undefined, 'topics')
  expect(await run()).toEqual(json('--preview', source).granted)
}, 30000)

it('rejects malformed manifests in both the CLI and installer', () => {
  const dir = fixture()
  const file = join(dir, 'invalid.sdplugin')
  const m = { api: 1, version: '1.0.0', id: 'demo', command: 'Demo', events: [], script: 'return { text: "OK" }' }
  for (const patch of [{ events: ['navigation', 'navigation'] }, { script: '  ' }, { permissions: ['notes', 'notes'] },
    { permissions: ['files'] }, { options: [{ key: 'test', label: 'Test', choices: ['x', 'x'] }] }, { grants: ['notes'] }]) {
    writeFileSync(file, JSON.stringify({ ...m, ...patch }))
    expect(cli('--check', file).status).toBe(1)
    expect(() => manageExtension(dir, 'install', '', file)).toThrow()
  }
  expect(extensionList(dir)).toEqual([])
}, 15000)

it('checks syntax without running and rejects invalid sidebar data and loops only during preview', () => {
  const dir = fixture()
  const file = join(dir, 'test.sdplugin')
  const put = (script: string) => writeFileSync(file, JSON.stringify({
    api: 1, version: '1.0.0', id: 'test', command: 'Test', events: [], script
  }, null, 2))
  put('return {')
  expect(cli('--check', file).status).toBe(1)
  put('while (true) {}')
  expect(json('--check', file).sha256).toBe(createHash('sha256').update(readFileSync(file)).digest('hex'))
  expect(cli('--preview', file).stderr).toMatch(/timeout|timed out/)
  put('return {text:"ok",rows:[{label:"x",value:"x",percent:101}]}')
  expect(cli('--preview', file).stderr).toContain('Invalid sidebar rows')
}, 15000)
