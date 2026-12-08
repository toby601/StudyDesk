import { expect, it } from 'vitest'
import { knowledge, noteLink } from './knowledge'

const rows = [
  { id: '8', course: '功与功率', title: '功', text: 'Work energy [[22::功]] [[22::功]] [[功]] [[新建]]' },
  { id: '22', course: 'Ideal Gas Law', title: '功', text: '气体膨胀 [[8::功]] [[99::功]]' },
  { id: '22', course: 'Ideal Gas Law', title: '温度', text: 'Kelvin [[功]]' }
]
it('resolves local and cross-course links without confusing duplicate names', () => {
  const view = knowledge(rows, '')
  expect(view.edges).toEqual([[0, 1], [1, 0], [2, 1]])
  expect(view.missing).toEqual([{ from: 0, label: '新建', local: true }, { from: 1, label: '99::功', local: false }])
  expect(view.nodes[0]).not.toHaveProperty('text')
  expect(noteLink('8', rows[1])).toBe('[[22::功]]')
  expect(noteLink('22', rows[1])).toBe('[[功]]')
})
it('matches course and body together, ranks titles first and treats punctuation literally', () => {
  expect(knowledge(rows, 'gas KELVIN').hits.map(n => n.title)).toEqual(['温度'])
  expect(knowledge(rows, '功').hits[0].title).toBe('功')
  expect(knowledge(rows, '膨胀').hits[0].excerpt).toContain('气体膨胀')
  expect(knowledge(rows, '.*').hits).toEqual([])
  expect(knowledge(rows, '   ').hits).toEqual([])
})
it('preserves encoded IDs and removes stale edges when a target disappears', () => {
  const target = { ...rows[2], id: '课%一' }
  const source = { ...rows[0], text: noteLink('8', target) }
  expect(knowledge([source, target], '').edges).toEqual([[0, 1]])
  expect(knowledge([source], '').missing[0].local).toBe(false)
})
