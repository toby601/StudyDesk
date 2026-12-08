import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '@renderer/lib/api'
import { toast } from '@renderer/design'
import { navigate } from '../router'
import { openHit, useLibrarySearch } from './CommandPalette'
import { noteLink } from '@shared/knowledge'
import { Globe, Network, Search, BookOpen } from 'lucide-react'
import type { Knowledge, NoteRef } from '@shared/knowledge'

type Mode = 'all' | 'edit' | 'search' | 'graph'
type Props = {
  close?: () => void
  mode: Mode; setMode: (mode: Mode) => void
  data?: Knowledge; current: number; disabled: boolean; pending: boolean
  search: string; setSearch: (value: string) => void; visit: (note: NoteRef) => void
}
export function KnowledgePanel({ close, mode, setMode, data, current, disabled, pending, search, setSearch, visit }: Props) {
  const { t } = useTranslation('settings')
  const library = useLibrarySearch(search, mode === 'search')
  const { t: palette } = useTranslation('palette')
  const [zoom, setZoom] = useState(1)
  const [includeText, setIncludeText] = useState(false)
  const [focus, choose] = useState('')
  const [page, go] = useState(0)
  const [limit, show] = useState(20)
  const arrow = useId().replace(/:/g, '')
  const nodes = data?.nodes ?? []
  const edges = data?.edges ?? []
  const key = (n: NoteRef) => JSON.stringify([n.id, n.title])
  const chosen = nodes.findIndex(n => key(n) === focus)
  const center = chosen >= 0 ? chosen : current >= 0 ? current : (edges[0]?.[0] ?? 0)
  const incoming = new Set(edges.filter(e => e[1] === center).map(e => e[0]))
  const outgoing = new Set(edges.filter(e => e[0] === center).map(e => e[1]))
  const neighbors = [...new Set([...outgoing, ...incoming])]
  const p = Math.min(page, Math.max(0, Math.ceil(neighbors.length / 6) - 1))
  const group = neighbors.slice(p * 6, p * 6 + 6)
  const places = group.map((index, i) => {
    const angle = 2 * Math.PI * i / group.length - Math.PI / 2
    return { index, x: 50 + Math.cos(angle) * 33, y: 50 + Math.sin(angle) * 34 }
  })
  const select = (n: NoteRef) => { choose(key(n)); go(0) }
  const hits = data?.hits ?? []
  const words = search.trim().split(/\s+/).filter(Boolean).map(w => w.replace(/[.*+?^$()|[\]\\]/g, '\\$&'))
  const [active, highlightNode] = useState<number | null>(null)
  const related = new Set<number>()
  const courses = new Map<string, number>()
  const positions = nodes.map((n, i) => {
    if (!courses.has(n.id)) courses.set(n.id, courses.size)
    const row = Math.floor(i / 3)
    const count = Math.min(3, nodes.length - row * 3)
    const col = row % 2 ? count - 1 - i % 3 : i % 3
    return { x: (col + .5) * 100 / count, y: 64 + row * 126 + (col % 2 ? 22 : 0) }
  })
  const height = Math.ceil(nodes.length / 3) * 126 + 48
  if (active !== null) for (const [a, b] of edges) {
    if (a === active) related.add(b)
    if (b === active) related.add(a)
  }
  const color = (id: string) => ['var(--accent)', 'light-dark(#23776e,#62caba)', 'light-dark(#99601e,#efb974)', 'light-dark(#34679a,#80b7ec)'][(courses.get(id) ?? 0) % 4]
  async function suggest() {
    if (api.remote) return
    try {
      const catalog: string[][] = []
      for (const n of nodes.slice(0, 100)) {
        const entry = [n.course, noteLink('', n)]
        if (includeText) {
          const view = await api.invoke('notes.view', { id: n.id, title: n.title })
          entry.push(view.text.slice(0, 240))
        }
        catalog.push(entry)
      }
      const format = 'Copy two links per line: [[id::title]] → [[id::title]]. Use different courses. Explain below in the requested language.'
      close?.()
      navigate({ name: 'chat', prompt: [t('plugins.kbPrompt'), format, JSON.stringify(catalog)].join('\n') })
    } catch (error) { toast.error((error as Error).message) }
  }

  function highlight(value: string) {
    if (!words.length) return value
    return value.split(new RegExp('(' + words.join('|') + ')', 'ig')).map((part, i) =>
      i % 2 ? <mark key={i}>{part}</mark> : part)
  }
  return <section className="kb">
    <div className="kb-tabs">
      {([['edit', BookOpen], ['search', Search], ['graph', Network], ['all', Globe]] as const).map(([name, Icon]) =>
        <button type="button" key={name} disabled={disabled} aria-pressed={mode === name}
          onClick={() => { setMode(name); if (name === 'graph') { choose(''); go(0) } }}>
          <Icon size={15}/>{t('plugins.kb' + name)}
        </button>)}
    </div>
    {!!data?.skipped.length && <p role="alert">{t('plugins.kbSkip')} {data.skipped.join(' · ')}</p>}
    {mode === 'all' && nodes.length > 0 && <>
      <div className="flex flex-wrap items-center justify-between gap-2 t-footnote">
        <span>{nodes.length} {t('plugins.kbedit')} · {edges.length} {t('plugins.outlinks')}</span>
        <button onClick={() => setZoom(Math.max(1, zoom - .25))} aria-label="−">−</button>
        <button onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
        <button onClick={() => setZoom(Math.min(2, zoom + .25))} aria-label="+">+</button>
        <label><input type="checkbox" checked={includeText} onChange={e => setIncludeText(e.target.checked)}/> {t('plugins.kbExcerpt')}</label>
        <button className="rounded-full bg-fill2 px-3 py-2" onClick={() => void suggest()}>{t('plugins.kbAI')}</button>
      </div>
      <div className="kb-canvas overflow-auto" style={{ maxHeight: '52vh' }}>
        <div className="kb-network" style={{ zoom, minWidth: 490, height }}>
          <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden="true">
            {edges.map(([a, b]) => {
              const start = positions[a], end = positions[b]
              const lit = active === a || active === b
              const bend = start.x === end.x ? 16 : 0
              const lift = Math.abs(start.x - end.x) > 45 ? 95 : 26
              return <path key={a + '-' + b} data-lit={lit} opacity={active === null || lit ? 1 : .16}
                d={`M${start.x} ${start.y} Q${(start.x + end.x) / 2 + bend} ${(start.y + end.y) / 2 - lift} ${end.x} ${end.y}`}/>
            })}
          </svg>
          {nodes.map((n, i) => <button type="button" key={key(n)} disabled={disabled}
            style={{ left: positions[i].x + '%', top: positions[i].y, color: color(n.id) }}
            data-muted={active !== null && active !== i && !related.has(i)}
            onMouseEnter={() => highlightNode(i)} onMouseLeave={() => highlightNode(null)}
            onFocus={() => highlightNode(i)} onBlur={() => highlightNode(null)}
            title={n.title + ' · ' + n.course} onClick={() => { highlightNode(null); select(n); setMode('graph') }}>
            <strong>{n.title}</strong><small>{n.course}</small>
          </button>)}
        </div>
      </div>
    </>}
    {mode === 'search' && <>
      <input autoFocus type="search" maxLength={160} className="w-full rounded-lg border border-line bg-field p-2"
        placeholder={t('plugins.kbHint')} aria-label={t('plugins.kbHint')} value={search}
        onChange={e => { setSearch(e.target.value); show(20) }}/>
      {search.trim() && !pending && <div aria-live="polite" className="kb-results">
        <p className="t-footnote text-text2">{t('plugins.kbMatches')} · {hits.length}</p>
        {hits.slice(0, limit).map(n => <button type="button" key={key(n)} disabled={disabled} onClick={() => visit(n)}>
          <strong>{highlight(n.title)}</strong> <small>{n.course} · {n.id}</small>
          <span>{highlight(n.excerpt)}</span>
        </button>)}
        {data?.records?.map((record, i) => <details key={i} className="border-b border-line py-3">
          <summary className="cursor-pointer break-words">{t('plugins.kb' + record.kind)} · {record.course} · {highlight(record.title)}</summary>
          <p className="whitespace-pre-wrap break-words py-2">{highlight(record.text)}</p>
        </details>)}
        {!library.searching && library.hits.map(h => <button type="button" key={h.id} onClick={() => { close?.(); openHit(h) }}>
          <strong>{palette('kinds.' + h.kind)} · {h.title}</strong> <small>{h.courseTitle}</small>
          <span>{highlight(h.snippet.replaceAll('**', ''))}</span>
        </button>)}
        {hits.length > limit && <button type="button" onClick={() => show(limit + 20)}>{t('plugins.kbMore')}</button>}
      </div>}
    </>}
    {mode === 'graph' && nodes[center] && <>
      <select className="w-full rounded-lg border border-line bg-field p-2" aria-label={t('plugins.kbFocus')}
        value={key(nodes[center])} onChange={e => { choose(e.target.value); go(0) }}>
        {nodes.map(n => <option key={key(n)} value={key(n)}>{n.title} · {n.course} ({n.id})</option>)}
      </select>
      <div className="kb-map kb-network kb-canvas">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <defs><marker id={arrow} markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto-start-reverse">
            <path d="M0 0L6 3L0 6Z" fill="currentColor"/></marker></defs>
          {places.map(({ index, x, y }) => <line key={index}
            x1={50 + (x - 50) * .44} y1={50 + (y - 50) * .44} x2={50 + (x - 50) * .56} y2={50 + (y - 50) * .56}
            markerStart={incoming.has(index) ? 'url(#' + arrow + ')' : undefined}
            markerEnd={outgoing.has(index) ? 'url(#' + arrow + ')' : undefined}/>)}
          {places.map(({ index, x, y }) => <line key={index} x1="50" y1="50" x2={x} y2={y}/>)}
        </svg>
        {[{ index: center, x: 50, y: 50 }, ...places].map(({ index, x, y }) => {
          const n = nodes[index]
          return <button type="button" key={key(n)} style={{ left: x + '%', top: y + '%', color: color(n.id) }}
            data-center={center === index} data-other={nodes[center].id !== n.id} disabled={disabled}
            title={n.title + ' · ' + n.course + ' (' + n.id + ')'} onClick={() => center === index ? visit(n) : select(n)}>
            <strong>{n.title}</strong><small>{n.course}</small>
          </button>
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2 t-footnote text-text2">
        {t('plugins.outlinks')} {outgoing.size} · {t('plugins.backlinks')} {incoming.size} · {t('plugins.kbGuide')}
        {neighbors.length > 6 && <><button disabled={!p} onClick={() => go(p - 1)}>←</button>
          {p + 1}/{Math.ceil(neighbors.length / 6)}<button disabled={p * 6 + 6 >= neighbors.length} onClick={() => go(p + 1)}>→</button></>}
      </div>
    </>}
  </section>
}
