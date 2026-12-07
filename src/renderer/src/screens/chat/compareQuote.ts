export type SnippetPart = { text: string; matched: boolean }
type Match =
  | { status: 'exact' | 'excerpt' | 'split' | 'missing'; parts: string[]; snippet?: SnippetPart[] }
  | { status: 'ambiguous'; parts: string[]; snippets: SnippetPart[][]; hasMore: boolean }

type Range = { start: number; end: number }
type Occurrence = { first: number; end: number; ranges: Range[]; excerpt?: boolean }
const previewLimit = 3

export function compareQuote(text: string, input: string, { continuousOnly = false } = {}): Match {
  const words = [...text.matchAll(/\S+/gu)]
  const trimmed = input.trim()
  if (!trimmed) return { status: 'missing', parts: [] }

  // A quotation copied from notes may include its enclosing quotation marks.
  // Prefer those marks literally when they also occur on the page.
  const literal = find(trimmed)
  if (literal.status !== 'missing') return literal
  const pairs = [['“', '”'], ['‘', '’'], ['"', '"'], ["'", "'"], ['«', '»']]
  if (pairs.some(([left, right]) => trimmed.startsWith(left) && trimmed.endsWith(right))) {
    const inner = trimmed.slice(1, -1).trim()
    if (inner) {
      const found = find(inner)
      return found.status === 'exact' ? { ...found, status: 'excerpt' } : found
    }
  }
  return literal

  function find(value: string): Match {
    const query = value.split(/\s+/u)
    const last = query[query.length - 1]
    const range = (start: number, end: number): Range => ({
      start: words[start].index!,
      end: words[end - 1].index! + words[end - 1][0].length
    })
    const continuous: Occurrence[] = []
    const split: Occurrence[] = []
    for (let i = 0; i < words.length; i++) {
      let prefix = 0
      while (prefix < query.length && words[i + prefix]?.[0] === query[prefix]) prefix++
      const end = i + query.length
      // Allow selection to end just before one sentence mark after a word. All
      // internal characters, including decimal points, signs and units, stay literal.
      const tail = words[end - 1]?.[0]
      const excerpt = prefix === query.length - 1 && /\p{L}$/u.test(last) &&
        tail?.slice(0, -1) === last && /[.,;:!?]$/u.test(tail)
      if (prefix === query.length || excerpt) {
        const hit = range(i, end)
        if (excerpt) hit.end--
        continuous.push({ first: i, end, ranges: [hit], excerpt })
        if (continuous.length > previewLimit) break
        continue
      }
      if (continuousOnly || continuous.length || split.length > previewLimit) continue
      for (let left = 4; left <= Math.min(prefix, query.length - 4); left++) {
        for (let gap = 1; gap <= 12; gap++) {
          const right = i + left + gap
          if (end + gap > words.length) break
          let k = left
          while (k < query.length && words[right + k - left][0] === query[k]) k++
          if (k !== query.length) continue
          split.push({ first: i, end: end + gap, ranges: [range(i, i + left), range(right, end + gap)] })
          if (split.length > previewLimit) break
        }
        if (split.length > previewLimit) break
      }
    }
    function contextFor(hit: Occurrence): SnippetPart[] {
      const window = range(Math.max(0, hit.first - 5), Math.min(words.length, hit.end + 5))
      const pieces: SnippetPart[] = []
      let cursor = window.start
      for (const span of hit.ranges) {
        if (cursor < span.start) pieces.push({ text: text.slice(cursor, span.start), matched: false })
        pieces.push({ text: text.slice(span.start, span.end), matched: true })
        cursor = span.end
      }
      if (cursor < window.end) pieces.push({ text: text.slice(cursor, window.end), matched: false })
      return pieces
    }
    const hits = continuous.length ? continuous : split
    if (!hits.length) return { status: 'missing', parts: [] }
    if (hits.length > 1) {
      const snippets = hits.slice(0, previewLimit).map(contextFor)
      return { status: 'ambiguous', parts: [], snippets, hasMore: hits.length > previewLimit }
    }
    const [hit] = hits
    const [first, second] = hit.ranges
    const part = text.slice(first.start, first.end)
    if (second) return { status: 'split', parts: [
      part, text.slice(first.end, second.start).trim(), text.slice(second.start, second.end)
    ] }
    return { status: hit.excerpt ? 'excerpt' : 'exact', parts: [part], ...(continuousOnly && { snippet: contextFor(hit) }) }
  }
}
