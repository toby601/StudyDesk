import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Network, Search, BookOpen } from 'lucide-react'
import type { Knowledge, NoteRef } from '@shared/knowledge'

type Mode = 'edit' | 'search' | 'graph'
type Props = {
  mode: Mode; setMode: (mode: Mode) => void
  data?: Knowledge; current: number; disabled: boolean; pending: boolean
  search: string; setSearch: (value: string) => void; visit: (note: NoteRef) => void
}
export function KnowledgePanel({ mode, setMode, data, current, disabled, pending, search, setSearch, visit }: Props) {
  const { t } = useTranslation('settings')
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
    const angle = 2 * Math.PI * i / group.length
    return { index, x: 50 + Math.cos(angle) * 34, y: 50 + Math.sin(angle) * 37 }
  })
  const select = (n: NoteRef) => { choose(key(n)); go(0) }
  const hits = data?.hits ?? []
  const words = search.trim().split(/\s+/).filter(Boolean).map(w => w.replace(/[.*+?^$()|[\]\\]/g, '\\$&'))
  function highlight(value: string) {
    if (!words.length) return value
    return value.split(new RegExp('(' + words.join('|') + ')', 'ig')).map((part, i) =>
      i % 2 ? <mark key={i}>{part}</mark> : part)
  }
  return <section className="kb">
    <div className="kb-tabs">
      {([['edit', BookOpen], ['search', Search], ['graph', Network]] as const).map(([name, Icon]) =>
        <button type="button" key={name} disabled={disabled} aria-pressed={mode === name}
          onClick={() => { setMode(name); if (name === 'graph') { choose(''); go(0) } }}>
          <Icon size={15}/>{t('plugins.kb' + name)}
        </button>)}
    </div>
    {!!data?.skipped.length && <p role="alert">{t('plugins.kbSkip')} {data.skipped.join(' · ')}</p>}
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
        {hits.length > limit && <button type="button" onClick={() => show(limit + 20)}>{t('plugins.kbMore')}</button>}
      </div>}
    </>}
    {mode === 'graph' && nodes[center] && <>
      <select className="w-full rounded-lg border border-line bg-field p-2" aria-label={t('plugins.kbFocus')}
        value={key(nodes[center])} onChange={e => { choose(e.target.value); go(0) }}>
        {nodes.map(n => <option key={key(n)} value={key(n)}>{n.title} · {n.course} ({n.id})</option>)}
      </select>
      <div className="kb-map">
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
          return <button type="button" key={key(n)} style={{ left: x + '%', top: y + '%' }}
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
