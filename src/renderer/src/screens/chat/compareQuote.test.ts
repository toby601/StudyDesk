import { describe, expect, it } from 'vitest'
import { compareQuote } from './compareQuote'

describe('checking selected passages', () => {
  const page = 'The final equilibrium temperature of the mixed system is 22.4°C. Find the specific heat of the metal.'
  it('keeps exact matches and returns source line breaks', () => {
    expect(compareQuote('Find the specific\nheat.', 'Find the specific heat.')).toEqual({
      status: 'exact', parts: ['Find the specific\nheat.']
    })
  })
  it('finds a word-ending excerpt with a paired quote wrapper', () => {
    expect(compareQuote(page, '“Find the specific heat of the metal”')).toEqual({
      status: 'excerpt', parts: ['Find the specific heat of the metal']
    })
  })
  it('retains literal quotes when they appear in the source', () => {
    expect(compareQuote('It says “specific heat”.', '“specific heat”.').status).toBe('exact')
  })
  it('does not choose between a standalone match and one before punctuation', () => {
    expect(compareQuote('specific heat and specific heat.', 'specific heat').status).toBe('ambiguous')
  })
  it('handles repeated wrapped passages', () => {
    expect(compareQuote(page+' '+page, '“Find the specific heat of the metal”').status).toBe('ambiguous')
  })
  it.each([
    ['0.400 kg', '0.4 kg'], ['−22.4°C.', '22.4°C'], ['22.4°C.', '22.4K'],
    ['22.4°C.', '22,4°C'], ['metallic.', 'metal'], ['heat.', '“heat'],
    ['mass, then heat.', 'mass then heat'], ['T − 2', 'T + 2']
  ])('keeps meaningful differences in %s versus %s', (source, query) => {
    expect(compareQuote(source, query).status).toBe('missing')
  })
  it('still shows the exact material omitted between two fragments', () => {
    expect(compareQuote('one two three four skip five six seven eight', 'one two three four five six seven eight')).toEqual({
      status:'split', parts:['one two three four','skip','five six seven eight']
    })
  })
  it('handles empty input', () => expect(compareQuote(page,'  ').status).toBe('missing'))
})

describe('ambiguous quotation previews', () => {
  it('keeps source spelling, line breaks and punctuation outside the marked selection', () => {
    const r = compareQuote('First: hot\nmetal. Later: hot metal in water.', '“hot metal”')
    expect(r.status).toBe('ambiguous')
    if (r.status !== 'ambiguous') throw Error('expected excerpts')
    expect(r.snippets.map(s => s.filter(p => p.matched).map(p => p.text))).toEqual([['hot\nmetal'], ['hot metal']])
    expect(r.snippets[0].find(p => p.text.startsWith('.'))?.matched).toBe(false)
    expect(r.hasMore).toBe(false)
  })
  it('shows at most three contexts and signals further matches', () => {
    for (const n of [3, 4, 10]) {
      const r = compareQuote('heat '.repeat(n), 'heat')
      if (r.status !== 'ambiguous') throw Error('expected excerpts')
      expect(r.snippets).toHaveLength(3)
      expect(r.hasMore).toBe(n > 3)
    }
  })
  it('shows the gap as unmarked original text between matched fragments', () => {
    const source = 'a b c d FIRST e f g h ' + 'pad '.repeat(13) + 'a b c d SECOND e f g h'
    const r = compareQuote(source, 'a b c d e f g h')
    if (r.status !== 'ambiguous') throw Error('expected excerpts')
    expect(r.snippets).toHaveLength(2)
    for (const [i, gap] of [' FIRST ', ' SECOND '].entries()) {
      expect(r.snippets[i].filter(p => p.matched).map(p => p.text)).toEqual(['a b c d', 'e f g h'])
      expect(r.snippets[i]).toContainEqual({ text: gap, matched: false })
    }
  })
  it('still finds a later continuous match after many split candidates', () => {
    const q = 'a b c d e f g h'
    expect(compareQuote('a b c d skip e f g h '.repeat(8) + q, q)).toEqual({status:'exact',parts:[q]})
  })
})

it('only accepts continuous wording when searching other pages', () => {
  const quote = 'a b c d e f g h'
  const split = 'a b c d then e f g h'
  const options = { continuousOnly: true }
  expect(compareQuote(split, quote, options).status).toBe('missing')
  expect(compareQuote([split, quote, quote].join(' '), quote, options).status).toBe('ambiguous')
  expect(compareQuote('0.400 kg', '0.450 kg', options).status).toBe('missing')
})

it('previews the actual matched occurrence, preserving punctuation and source whitespace', () => {
  const r = compareQuote('preheat elsewhere. then heat,\nnext line', '“heat”', { continuousOnly: true })
  expect(r.status).toBe('excerpt')
  if (r.status !== 'excerpt') throw Error('expected excerpt')
  expect(r.snippet).toEqual([
    { text: 'preheat elsewhere. then ', matched: false },
    { text: 'heat', matched: true },
    { text: ',\nnext line', matched: false }
  ])
})
