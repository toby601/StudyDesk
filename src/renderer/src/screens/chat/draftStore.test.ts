import { describe, it, expect } from 'vitest'
import { createDraftStore } from './draftStore'

const setup = () => {
  const data = new Map<string, string>()
  const start = () => createDraftStore(() => ({
    getItem: k => data.get(k) ?? null, setItem: (k, v) => { data.set(k, v) }, removeItem: k => { data.delete(k) }
  }))
  return { start, data }
}
const draft = (text: string) => ({ text, files: [], mentions: [] })

describe('per-thread draft recovery', () => {
  it('preserves quotes and Unicode independently across restarts', () => {
    const { start } = setup()
    const a = start()
    a.set('A', draft('> absolute pressure\n\n为什么？  '))
    a.set('B', draft('定容'))
    const b = start()
    expect(b.get('A')?.text).toBe('> absolute pressure\n\n为什么？  ')
    b.set('A', draft(''))
    expect(start().get('A')).toBeUndefined()
    expect(start().get('B')?.text).toBe('定容')
    b.delete('B')
    expect(start().has('B')).toBe(false)
  })
  it('restores only managed attachment references and isolates same names', () => {
    const { start } = setup()
    const store = start()
    const token = (s: string) => 'studydesk-draft://' + s.repeat(32) + '/第22讲.txt'
    store.set('A', { ...draft(''), files: [token('a')] })
    store.set('B', { ...draft('B'), files: [token('b')] })
    expect(start().get('A')).toMatchObject({ files: [token('a')], reattach: [] })
    store.delete('A')
    expect(start().get('B')?.files).toEqual([token('b')])
  })
  it('keeps references but never replays a file grant', () => {
    const { start, data } = setup()
    const a = start()
    a.set('A', { text: '', mentions: [{ kind: 'lesson', title: 'Lecture 22' }], files: ['D:/private/gas.pdf'] })
    expect(a.get('A')?.files).toHaveLength(1)
    expect([...data.values()].join('')).not.toContain('private')
    expect(start().get('A')).toMatchObject({ mentions: [{ title: 'Lecture 22' }], files: [], reattach: ['gas.pdf'] })
  })
  it('preserves unsent input when a new chat receives an id', () => {
    const { start } = setup()
    const a = start()
    a.set('@new', draft('test'))
    a.move('@new', 'B')
    expect(start().get('B')?.text).toBe('test')
    expect(start().has('@new')).toBe(false)
  })
  it('retains an in-memory fallback when storage is inaccessible', () => {
    const a = createDraftStore(() => { throw Error('offline') })
    expect(a.set('B', draft('local'))).toBe(false)
    expect(a.get('B')?.text).toBe('local')
  })
})
