import { describe, expect, it } from 'vitest'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { extractCitations, linkCitations } from '@engine/assistant'
import { ToolArgs } from '../toolkit'
import { PackStore } from '../../store/packStore'
import { readMaterial } from './research'

describe('physical pages inside a multi-page search chunk', () => {
  it('keeps source pages separate and marks the range when exact page text is unavailable', () => {
    const directory = mkdtempSync(join(tmpdir(), 'source-pages-'))
    try {
      const source = join(directory, 'sources', 'lecture')
      mkdirSync(source, { recursive: true })
      writeFileSync(join(source, 'chunks.json'), JSON.stringify([
        { id: 'c1', sourceID: 'lecture', ordinal: 0, page: 4, pageEnd: 10, text: 'tail rotor and spring' }
      ]))
      const store = new PackStore('test', directory)
      const read = (page: number) => readMaterial(store, new ToolArgs({ source_id: 'lecture', page_from: page }))
      expect(read(4)).toMatchObject({ text: expect.stringContaining('[pp.4-10; exact page undetermined]') })
      writeFileSync(join(source, 'pages.json'), JSON.stringify({ version: 1, pages: [
        { number: 4, text: 'tail rotor' }, { number: 8, text: 'spring' }
      ] }))
      expect(read(4)).toMatchObject({ text: expect.stringContaining('[p.4] tail rotor') })
      expect(read(4)).toMatchObject({ text: expect.not.stringContaining('spring') })
      expect(read(8)).toMatchObject({ text: expect.stringContaining('[p.8] spring') })
      expect(read(7)).toMatchObject({ text: expect.not.stringContaining('[p.') })
    } finally { rmSync(directory, { recursive: true, force: true }) }
  })
})

it('links each numbered page in a Chinese PDF citation', () => {
  const text = '（来源：Spring slides，PDF 第 8、10 页）'
  expect(extractCitations(text)).toEqual([{title:'Spring slides',page:8},{title:'Spring slides',page:10}])
  expect(linkCitations(text)).toContain('&p=8)')
  expect(linkCitations(text)).toContain('&p=10)')
})

it('recognizes Chinese book titles with or without a colon, without treating prose as citations', () => {
  const title = 'Mechanical Work'
  for (const label of ['来源', '來源：']) {
    const text = `（${label}《${title}》，第 23 页）`
    expect(extractCitations(text)).toEqual([{title,page:23}])
    expect(linkCitations(text)).toContain('&p=23)')
    expect(extractCitations('`' + text + '`')).toEqual([])
  }
  expect(extractCitations('（来源尚未确认，第 23 页）')).toEqual([])
})
