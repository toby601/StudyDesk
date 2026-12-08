import { expect, it } from 'vitest'
import { onlineCatalog } from './pluginDownload'
import { accessChanges, hasUpdate } from '@shared/pluginListing'

const entry = {
  id: 'test', command: 'Example', description: 'Read counts', version: '1.10.0',
  permissions: ['attempts'], events: [], sha256: 'a'.repeat(64),
  url: 'https://raw.githubusercontent.com/toby601/StudyDesk/' + 'b'.repeat(40) + '/packages/test.sdplugin'
}
const load = (items: unknown[]) => onlineCatalog(async () => new Response(JSON.stringify(items)))

it('accepts RC8 catalog entries and descending release histories', async () => {
  await expect(load([entry])).resolves.toEqual([entry])
  const enhanced = { ...entry, author: 'A', history: [
    { version: '1.10.0', notes: 'Counts' }, { version: '1.9.0', notes: 'First version' }
  ] }
  await expect(load([enhanced])).resolves.toEqual([enhanced])
  expect(hasUpdate('1.10.0', '1.9.0')).toBe(true)
  expect(hasUpdate('1.9.0', '1.10.0')).toBe(false)
  expect(hasUpdate('1.0.0', '')).toBe(true)
  expect(hasUpdate('1.0.0', '1.0.0')).toBe(false)
})

it('rejects malformed metadata and mutable package paths before rendering', async () => {
  const first = { version: entry.version, notes: 'First' }
  for (const patch of [
    { author: '' }, { author: 'spoof\u202e' }, { history: [first, first] }, { history: [] },
    { history: [{ version: '2.0.0', notes: 'Mismatch' }] }, { history: [{ ...first, notes: 'x'.repeat(501) }] },
    { url: entry.url.replace('b'.repeat(40), 'main') }, { version: '01.2.3' },
    { permissions: ['attempts', 'attempts'] }, { events: ['navigation', 'navigation'] }
  ]) await expect(load([{ ...entry, ...patch }])).rejects.toThrow()
  await expect(load([entry, entry])).rejects.toThrow()
})

it('distinguishes changes in requested fields from the current grants', () => {
  expect(accessChanges({ permissions: ['topics', 'objectives'], events: ['navigation'] },
    { permissions: ['topics', 'notes'], events: [] })).toEqual({
    requested: ['topics', 'objectives', 'navigation'], added: ['objectives', 'navigation'], removed: ['notes']
  })
})
