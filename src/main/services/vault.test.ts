import { it, expect, afterEach } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { plugins, updatePlugins, exportVault, recipe, standard } from './vault'

const dirs: string[] = []
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }) })
function fixture() {
  const parent = mkdtempSync(join(tmpdir(), 'sd-vault-'))
  dirs.push(parent)
  const root = join(parent, 'private')
  const course = join(root, 'Packs', 'demo')
  mkdirSync(course, { recursive: true })
  writeFileSync(join(course, 'pack.json'), JSON.stringify({
    title: '![x](https://example.org)', skills: [{ title: 'Hidden topic', objectives: ['goal'] }],
    glossary: [{ term: 'T', definition: 'D', private: 'secret' }], sources: ['secret']
  }))
  return { root, parent }
}
it('exports only selected fields and strips nested private data', async () => {
  const { root, parent } = fixture()
  const result = await exportVault(root, parent, { api: 1, id: 'terms', sections: ['glossary'], format: 'json' })
  expect(JSON.parse(readFileSync(join(result.path, 'course-1.json'), 'utf8'))).toEqual({
    title: '![x](https://example.org)', glossary: [{ term: 'T', definition: 'D' }]
  })
})
it('preserves edited notes and escapes embeds', async () => {
  const { root, parent } = fixture()
  const a = await exportVault(root, parent, standard)
  const file = join(a.path, 'course-1.md')
  expect(readFileSync(file, 'utf8')).not.toContain('![x]')
  writeFileSync(file, 'my note')
  expect((await exportVault(root, parent, standard)).path).not.toBe(a.path)
  expect(readFileSync(file, 'utf8')).toBe('my note')
})
it('rejects destinations inside the active profile', async () => {
  const { root } = fixture()
  await expect(exportVault(root, join(root, 'Packs'), standard)).rejects.toThrow()
})
it('rejects scripts, private fields, traversal and unknown API versions', async () => {
  const file = join(fixture().parent, 'plugin.json')
  for (const patch of [{ script: 'run' }, { sections: ['chats'] }, { id: '../x' }, { api: 2 }]) {
    writeFileSync(file, JSON.stringify({ ...standard, ...patch }))
    await expect(recipe(file)).rejects.toThrow()
  }
})

it('isolates installations and exports only authorized progress fields', async () => {
  const { root, parent } = fixture()
  const other = fixture().root
  const plugin: typeof standard = { api: 1, id: 'history', sections: ['attempts', 'reviews'], format: 'json' }
  updatePlugins(root, 'install', plugin.id, plugin)
  expect(plugins(root)[0].enabled).toBe(false)
  updatePlugins(root, 'enable', plugin.id)
  expect(plugins(root)[0].enabled).toBe(true)
  expect(plugins(other)).toEqual([])
  writeFileSync(join(root, 'Packs', 'demo', 'progress.json'), JSON.stringify({
    notes: { a: 'private' }, attempts: [{ exerciseID: 'q', credit: 1, input: 'private' }],
    cards: { a: { due: '2026-12-09T00:00:00.000Z' } }
  }))
  const out = await exportVault(root, parent, plugin)
  const data = readFileSync(join(out.path, 'course-1.json'), 'utf8')
  expect(data).not.toContain('private')
  expect(JSON.parse(data).attempts[0].credit).toBe(1)
  expect(JSON.parse(data).reviews[0].id).toBe('a')
  updatePlugins(root, 'disable', plugin.id)
  expect(plugins(root)[0].enabled).toBe(false)
  updatePlugins(root, 'remove', plugin.id)
  expect(plugins(root)).toEqual([])
})
