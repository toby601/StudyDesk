export interface NoteRef { id: string; course: string; title: string }
export interface NoteHit extends NoteRef { excerpt: string; score: number }
export interface Knowledge {
  nodes: NoteRef[]
  edges: [number, number][]
  missing: { from: number; label: string; local: boolean }[]
  hits: NoteHit[]
  records?: { kind: 'tutor' | 'mistake'; course: string; title: string; text: string }[]
  skipped: string[]
}
export function noteLink(source: string, target: NoteRef) {
  return '[[' + (target.id === source && !target.title.includes('::') ? '' : encodeURIComponent(target.id) + '::') + target.title + ']]'
}

export function knowledge(rows: (NoteRef & { text: string })[], query: string, skipped: string[] = []): Knowledge {
  const key = (id: string, title: string) => JSON.stringify([id, title])
  const lookup = new Map(rows.map((r, i) => [key(r.id, r.title), i]))
  const nodes = rows.map(({ id, course, title }) => ({ id, course, title }))
  const edges: Knowledge['edges'] = []
  const missing: Knowledge['missing'] = []
  const hits: NoteHit[] = []
  const terms = [...new Set(query.trim().toLowerCase().split(/\s+/).filter(Boolean))]
  rows.forEach(({ id, title, course, text }, from) => {
    const seen = new Set<number | string>()
    for (const m of text.matchAll(/\[\[([^\[\]\r\n]{1,512})\]\]/g)) {
      const label = m[1]
      if (label.trim() !== label) continue
      const split = label.indexOf('::')
      let dest = id
      if (split >= 0) {
        try { dest = decodeURIComponent(label.slice(0, split)) } catch { dest = '' }
      }
      const name = split < 0 ? label : label.slice(split + 2)
      const to = lookup.get(key(dest, name))
      if (to === from || seen.has(to ?? label)) continue
      seen.add(to ?? label)
      if (to !== undefined) edges.push([from, to])
      else missing.push({ from, label, local: split < 0 && label.length <= 80 })
    }
    if (!terms.length) return
    const heading = title.toLowerCase(), body = text.toLowerCase(), category = course.toLowerCase()
    let score = 0, offset = Infinity
    for (const word of terms) {
      const pos = body.indexOf(word)
      if (pos >= 0) offset = Math.min(offset, pos)
      if (heading.includes(word)) score += heading === word ? 10 : 5
      else if (pos >= 0) score += 2
      else if (category.includes(word)) score++
      else return
    }
    const start = Number.isFinite(offset) ? Math.max(0, offset - 34) : 0
    const excerpt = (start ? '…' : '') + text.slice(start, start + 135).replace(/\s+/g, ' ') + (text.length > start + 135 ? '…' : '')
    hits.push({ ...nodes[from], score, excerpt })
  })
  hits.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
  return { nodes, edges, missing, hits, skipped }
}
