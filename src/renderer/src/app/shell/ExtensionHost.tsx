import { accessChanges, hasUpdate, type PluginListing } from '@shared/pluginListing'
import './plugins.css'
import { CourseNote } from './CourseNote'
import { extensionCatalog } from '@shared/extensionCatalog'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Activity, ChartColumn, Puzzle, Search, Download, Settings2, Cloud, Package, Check, RefreshCw } from 'lucide-react'
import { Button, Switch, toast } from '@renderer/design'
import { api } from '@renderer/lib/api'
import { useRpc } from '@renderer/lib/useRpc'
import { useNav } from '../router'
import { registerCommands } from './paletteStore'

const refresh = 'studydesk-extensions-changed'
const invoke = (id: string, event: 'command' | 'navigation') =>
  api.invoke('extensions.run', { id, event, page: useNav.getState().route.name })

function PluginArt({ id }: { id: string }) {
  const visits = id === 'page-visits'
  const Glyph = visits ? Activity : id.includes('dashboard') ? ChartColumn : Puzzle
  return <div className={'plugin-art ' + (visits ? 'plugin-mint' : '')} aria-hidden="true">
    <span><Glyph size={26} strokeWidth={1.8} /></span>
    {visits ? <div className="plugin-heat">
      {Array.from({ length: 72 }, (_, i) => <i key={i} style={{ opacity: 0.12 + ((i * 7 + i * i * 3) % 17) / 21 }} />)}
    </div> : <div className="plugin-bars">
      {[26, 45, 36, 72, 51, 64, 89, 70, 98].map((height, i) =>
        <i key={i} style={{ height: height + '%', opacity: .24 + i * .09 }} />)}
    </div>}
  </div>
}

// RC8 catalog entries predate author and history metadata. Only attribute the exact sample packages.
const samples: Record<string, string> = {
  'ce04e999031e3d396f33a08b13337f54c3e3ae7922f2b7072053118af2e4a501': 'page-visits',
  'c1413e847ffe849d3a59b4c6558e1a01975ca13778ec3ccb02a612ae76d32073': 'study-dashboard-plus'
}
function sample(entry: PluginListing) {
  return samples[entry.sha256] === entry.id
}

export function ExtensionSettings({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation('settings')
  const { data, reload } = useRpc('extensions.list', undefined)
  const [preview, setPreview] = useState<PluginListing>()
  const [selected, setSelected] = useState('')
  const [url, setUrl] = useState('')
  const [digest, setDigest] = useState('')
  const [fetching, setFetching] = useState(false)
  const loadOnline = () => api.invoke('extensions.online')
  const [online, setOnline] = useState<Awaited<ReturnType<typeof loadOnline>>>()
  async function refreshOnline() {
    setFetching(true)
    try { setOnline(await loadOnline()) }
    catch (error) { toast.error((error as Error).message) }
    finally { setFetching(false) }
  }
  async function manage(action: 'online' | 'update' | 'rollback' | 'github' | 'catalog' | 'option' | 'theme' | 'compact' | 'install' | 'enable' | 'disable' | 'remove' | 'grant' | 'revoke', id = '', permission?: string, key?: string) {
    try {
      if (action === 'online') setFetching(true)
      await api.invoke('extensions.manage', { action, id, permission, key })
      if (action === 'online') setPreview(undefined)
      if (action === 'catalog') setSelected(id)
      if (action === 'online' || action === 'install' || action === 'github') { setTab('installed'); setQuery('') }
      if (action === 'remove') setSelected('')
      await reload()
      window.dispatchEvent(new Event(refresh))
    } catch (error) { toast.error((error as Error).message) }
    finally { if (action === 'online') setFetching(false) }
  }
  const [tab, setTab] = useState<'discover' | 'installed' | 'tools' | 'notes'>('discover')
  const [query, setQuery] = useState('')
  const matches = (entry: { command: string; id: string; description: string }) =>
    [entry.command, entry.id, entry.description].join(' ').toLowerCase().includes(query.trim().toLowerCase())
  const entries = [...(online ?? []), ...extensionCatalog.filter(local => !online?.some(e => e.id === local.id))].filter(matches)
  const installed = data?.filter(matches) ?? []
  const openDetails = (id: string) => setSelected(id)
  const updates = online?.filter(entry => data?.some(item => item.id === entry.id && hasUpdate(entry.version, item.version))) ?? []
  if (preview) {
    const current = data?.find(item => item.id === preview.id)
    const upgrade = current && hasUpdate(preview.version, current.version)
    const changes = accessChanges(preview, current)
    const author = sample(preview) ? 'StudyDesk' : preview.author || t('plugins.unspecified')
    const history = preview.history ?? (sample(preview) ? [
      ...(preview.id === 'study-dashboard-plus' ? [{ version: '1.1.0', notes: t('plugins.goalCounts') }] : []),
      { version: '1.0.0', notes: t('plugins.firstRelease') }
    ] : [])
    const label = (key: string) => key === 'navigation' ? t('plugins.navigation') : t(('data.field_' + key) as 'data.field_notes')
    return <div className="plugin-browser plugin-review space-y-4">
      <Button size="md" disabled={fetching} onClick={() => setPreview(undefined)}>{t('plugins.back')}</Button>
      <div className="rounded-xl overflow-hidden"><PluginArt id={preview.id} /></div>
      <div>
        <h3 className="text-lg font-semibold">{preview.command}</h3>
        <p className="text-text2 t-footnote">{t('plugins.author')} · {author} · {preview.id}</p>
        <p className="mt-2">{preview.description}</p>
      </div>
      <section>
        <h4 className="font-semibold">{t('plugins.access')}</h4>
        <div className="flex flex-wrap gap-2 mt-2">
          {changes.requested.map(k => <span className="plugin-tag" key={k}>
            {upgrade && changes.added.includes(k) && <strong className="text-accent-text">{t('plugins.added')} · </strong>}{label(k)}
          </span>)}
          {!changes.requested.length && <span>{t('plugins.none')}</span>}
          {upgrade && changes.removed.map(k => <span key={k} className="plugin-tag">{t('plugins.removed')} · {label(k)}</span>)}
        </div>
        {!!preview.permissions.length && <p className="t-footnote text-text2 mt-2">{t('data.readAccess')}</p>}
      </section>
      <section>
        <h4 className="font-semibold">{t('plugins.history')}</h4>
        {history.map(row => <div key={row.version} className="plugin-change"><strong>v{row.version}</strong><span>{row.notes}</span></div>)}
        {!history.length && <p className="text-text2">{t('plugins.unspecified')}</p>}
      </section>
      <details className="t-footnote text-text2">
        <summary className="cursor-pointer">{t('plugins.source')}</summary>
        <p className="select-text">{preview.url}</p><p className="select-text">SHA-256 · {preview.sha256}</p>
      </details>
      {upgrade && <p className="rounded-xl bg-fill1 p-3">{t('plugins.reset')}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong>{current && (current.version ? 'v' + current.version : t('plugins.legacy')) + ' → '}v{preview.version}</strong>
        {current && !upgrade ? <Button size="md" onClick={() => { setPreview(undefined); openDetails(current.id) }}>{t('plugins.details')}</Button>
          : <button className="plugin-install" disabled={!data || fetching} onClick={() => void manage('online', preview.id, undefined, preview.sha256)}>
            <Download size={15}/>{upgrade ? t('plugins.upgrade') : t('plugins.install')}</button>}
      </div>
    </div>
  }
  return <div className="plugin-browser w-full min-w-0 space-y-4">
    {!selected && <>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line">
        <div className="flex flex-wrap gap-x-4">
          {(['discover', 'installed', 'notes', 'tools'] as const).map(key =>
            <button type="button" key={key} aria-pressed={tab === key} className="plugin-tab"
              onClick={() => { setTab(key); setQuery('') }}>
              {t(`plugins.${key}`)}{key === 'installed' && <span className="ml-1.5 tabular-nums">{data?.length ?? 0}</span>}
            </button>)}
        </div>
        {(tab === 'discover' || tab === 'installed') && <button className="inline-flex items-center gap-1.5 text-text2 py-2 hover:text-text"
          disabled={fetching} onClick={() => void refreshOnline()}>
          <RefreshCw size={14} className={fetching ? 'animate-spin' : ''} />
          {tab === 'installed' ? t('plugins.check') : online ? t('plugins.refresh') : t('plugins.online')}
        </button>}
      </div>
      {(tab === 'discover' || tab === 'installed') && <label className="flex items-center gap-2 rounded-xl border border-line bg-field px-3 py-2.5 focus-within:ring-1 focus-within:ring-accent">
        <Search size={17} className="text-text3" />
        <input type="search" aria-label={t('plugins.search')} placeholder={t('plugins.search')}
          value={query} onChange={e => setQuery(e.target.value)} className="min-w-0 flex-1 bg-transparent outline-none" />
      </label>}
      {tab === 'discover' && <div className="plugin-grid">
        {entries.map(entry => {
          const current = data?.find(item => item.id === entry.id)
          const remote = online?.find(e => e.id === entry.id)
          const upgrade = current && remote && hasUpdate(remote.version, current.version)
          const install = () => remote ? setPreview(remote) : manage('catalog', entry.id)
          return <article className="plugin-card" key={entry.id}>
            <PluginArt id={entry.id} />
            <div className="flex flex-1 flex-col gap-2 p-4">
              <div className="flex items-center justify-between gap-2 text-text3 t-footnote">
                <span className="inline-flex items-center gap-1">{remote ? <Cloud size={14} /> : <Package size={14} />}
                  {remote ? t('plugins.community') : t('plugins.bundled')}</span>
                <span>v{entry.version}</span>
              </div>
              <h3 className="text-base font-semibold break-words">{remote
                ? <button className="text-left hover:underline" onClick={() => setPreview(remote)}>{entry.command}</button>
                : entry.command}</h3>
              <span className="text-text3 t-footnote">{t('plugins.author')} · {!remote || sample(remote) ? 'StudyDesk' : remote.author || t('plugins.unspecified')}</span>
              <p className="text-text2 leading-relaxed flex-1 break-words">{entry.description}</p>
              <div className="flex flex-wrap gap-1.5 py-1">
                {entry.events.length > 0 && <span className="plugin-tag">{t('plugins.navigation')}</span>}
                {entry.permissions.map(k => <span className="plugin-tag" key={k}>{t(('data.field_' + k) as 'data.field_notes')}</span>)}
              </div>
              <div className="flex items-center justify-between gap-2">
                {current && <span className="inline-flex items-center gap-1.5 text-text2"><Check size={15}/>{t('plugins.installed')}</span>}
                {current && !upgrade ? <Button size="md" onClick={() => openDetails(entry.id)}>{t('plugins.details')}</Button>
                  : <button className="plugin-install" disabled={!data || fetching} onClick={() => void install()}>
                    {remote ? (upgrade ? t('plugins.reviewUpdate') : t('plugins.view')) : <><Download size={15}/>{t('plugins.install')}</>}</button>}
              </div>
            </div>
          </article>
        })}
      </div>}
      {tab === 'installed' && online && data && <div role="status" className="space-y-2">
        <p className="t-footnote text-text2">{t('plugins.updates')} · {updates.length}</p>
        {updates.filter(matches).map(entry => <button key={entry.id} className="plugin-update-row" onClick={() => setPreview(entry)}>
          <span>{entry.command} · v{entry.version}</span><strong>{t('plugins.reviewUpdate')}</strong>
        </button>)}
      </div>}
      {tab === 'installed' && installed.map(item => <div key={item.id} className="flex items-center gap-3 border-b border-line pb-4">
        <button className="flex items-center gap-3 flex-1 min-w-0 text-left" onClick={() => openDetails(item.id)}>
          <span className="rounded-xl bg-fill2 p-2.5"><Puzzle size={20}/></span>
          <span className="min-w-0"><strong className="block break-words">{item.command}</strong>
            <span className="text-text3 t-footnote">{item.version && 'v' + item.version + ' · '}{item.grants.length}/{item.permissions.length} {t('plugins.granted')}</span>
          </span>
        </button>
        <Switch label={item.command} checked={item.enabled} onChange={v => void manage(v ? 'enable' : 'disable', item.id)} />
        <button aria-label={t('plugins.details') + ' ' + item.command} className="p-2 rounded-lg hover:bg-fill2" onClick={() => openDetails(item.id)}><Settings2 size={18}/></button>
      </div>)}
      {((tab === 'installed' && !installed.length) || (tab === 'discover' && !entries.length)) &&
        <p role="status" className="text-center py-6 text-text2">{query ? t('plugins.noResults') : t('plugins.empty')}</p>}
    </>}
    <div hidden={!!selected || tab !== 'notes'}>
      <CourseNote plugins={data?.filter(item => item.enabled && item.noteTransform) ?? []} />
    </div>
    {!selected && tab === 'tools' && <div className="space-y-3">
      <Button size="md" onClick={() => void manage('install')}>{t('data.jsInstall')}</Button>
    {!selected && <details className="rounded-xl bg-fill1 p-3">
      <summary className="cursor-pointer font-medium">{t('plugins.github')}</summary>
      <form className="space-y-2 pt-3" onSubmit={async e => {
        e.preventDefault()
        setFetching(true)
        try { await manage('github', '', url.trim(), digest.trim()) }
        finally { setFetching(false) }
      }}>
        <label className="block">{t('plugins.url')}
          <input className="block w-full rounded-lg bg-fill2 p-2" required value={url}
            placeholder="https://raw.githubusercontent.com/owner/repo/commit/plugin.sdplugin"
            onChange={e => setUrl(e.target.value)} />
        </label>
        <label className="block">SHA-256
          <input className="block w-full rounded-lg bg-fill2 p-2" required pattern="[0-9a-fA-F]{64}"
            value={digest} onChange={e => setDigest(e.target.value)} />
        </label>
        <button className="rounded-lg bg-fill2 px-3 py-2" disabled={fetching}>{t('plugins.verify')}</button>
      </form>
    </details>}
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>}
    {selected && <Button size="md" onClick={() => setSelected('')}>{t('plugins.back')}</Button>}
    {data?.filter(item => selected === item.id).map(item => <div className="flex flex-wrap items-center gap-2" key={item.id}>
      <div className="basis-full overflow-hidden rounded-xl"><PluginArt id={item.id} /></div>
      <div className="flex-1 min-w-40 break-all">
        <div>{item.command} · {item.id}{item.version && ' · v' + item.version}</div>
        <div className="t-footnote text-text3">{item.events.length ? t('data.jsNavigation') : t('data.jsStorage')}</div>
      </div>
      {selected && <div className="basis-full rounded-xl bg-fill1 p-3">
        {item.description && <p className="mb-3 break-words">{item.description}</p>}
        <div className="mb-3 flex flex-wrap gap-2">
          <Button size="md" onClick={() => void manage('update', item.id)}>{t('plugins.update')}</Button>
          {item.rollback && <Button size="md" onClick={() => void manage('rollback', item.id)}>
            {t('plugins.rollback')} · {item.rollback}
          </Button>}
        </div>
        <strong>{t('plugins.configure')}</strong>
        {item.options.map(option => <label key={option.key} className="flex items-center justify-between gap-3 py-2">
          {option.label}
          <select className="max-w-[60%] rounded-lg bg-fill2 p-2" value={item.values[option.key]}
            onChange={e => void manage('option', item.id, e.target.value, option.key)}>
            {option.choices.map(value => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>)}
        <div className="flex flex-wrap gap-4 py-2">
          <label>{t('plugins.theme')}
            <select className="ml-2 rounded-lg bg-fill2 p-2" value={item.theme}
              onChange={e => void manage('theme', item.id, e.target.value)}>
              <option value="auto">{t('plugins.auto')}</option>
              <option value="pine">{t('plugins.pine')}</option>
              <option value="indigo">{t('plugins.indigo')}</option>
            </select>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={item.compact} onChange={e => void manage('compact', item.id, String(e.target.checked))} />
            {t('plugins.compact')}
          </label>
        </div>
      </div>}
      {item.permissions.length > 0 && <fieldset className="basis-full flex flex-wrap gap-3 rounded-lg bg-fill2 p-3">
        <legend className="t-footnote text-text3">{t('data.readAccess')}</legend>
        {item.permissions.map(key => <label key={key} className="flex items-center gap-1">
          <input type="checkbox" checked={item.grants.includes(key)}
            onChange={e => void manage(e.target.checked ? 'grant' : 'revoke', item.id, key)} />
          {t(('data.field_' + key) as 'data.field_notes')}
        </label>)}
      </fieldset>}
      <Button size="md" onClick={() => void manage(item.enabled ? 'disable' : 'enable', item.id)}>
        {item.enabled ? t('data.disablePlugin') : t('data.enablePlugin')}
      </Button>
      <Button size="md" disabled={!item.enabled} onClick={() => window.dispatchEvent(new CustomEvent('studydesk-command', { detail: item.id }))}>{t('data.runPlugin')}</Button>
      <Button size="md" variant="ghost" onClick={() => void manage('remove', item.id)}>{t('data.removePlugin')}</Button>
    </div>)}
  </div>
}

export function ExtensionHost() {
  const { t } = useTranslation('settings')
  const { data, reload } = useRpc('extensions.list', undefined, { skip: api.remote })
  const [panel, setPanel] = useState<{ title: string; theme: string; compact: boolean; text: string; rows: { label: string; value: string; percent?: number }[] }>()
  useEffect(() => {
    const changed = () => { setPanel(undefined); void reload() }
    window.addEventListener(refresh, changed)
    return () => window.removeEventListener(refresh, changed)
  }, [reload])
  useEffect(() => {
    if (!data || api.remote) return
    let active = true
    const enabled = data.filter(x => x.enabled)
    const run = async (id: string) => {
      const item = enabled.find(x => x.id === id)
      if (!item) return
      try {
        const result = await invoke(id, 'command')
        if (active) setPanel({ title: item.command, theme: item.theme, compact: item.compact, ...result })
      } catch (error) { toast.error((error as Error).message) }
    }
    const listener = (e: Event) => void run((e as CustomEvent).detail)
    window.addEventListener('studydesk-command', listener)
    const unregister = registerCommands('extensions', () => enabled.map(item => ({
      id: 'extension-' + item.id, group: 'actions', label: item.command, run: () => void run(item.id)
    })))
    const stop = useNav.subscribe((next, last) => {
      if (next.route.name === last.route.name) return
      for (const item of enabled) {
        if (item.events.includes('navigation')) void invoke(item.id, 'navigation').catch(() => {})
      }
    })
    return () => {
      active = false
      unregister()
      stop()
      window.removeEventListener('studydesk-command', listener)
    }
  }, [data])
  if (!panel) return null
  const accent = panel.theme === 'pine' ? '#37866c' : panel.theme === 'indigo' ? '#7264d6' : 'var(--accent)'
  return <aside style={{ borderTop: '4px solid ' + accent,  position: 'fixed', right: 12, top: 64, bottom: 12, width: 'min(350px, 92vw)', zIndex: 90, background: 'var(--bg, Canvas)' }}
    className="overflow-auto rounded-xl border border-line p-4 shadow-xl">
    <div className="flex items-center justify-between gap-2">
      <strong className="break-all">{panel.title}</strong>
      <Button size="md" onClick={() => setPanel(undefined)}>{t('data.jsClose')}</Button>
    </div>
    <p className="mt-4 whitespace-pre-wrap break-words">{panel.text}</p>
    <dl className="mt-3">
      {panel.rows.map((row, i) => <div key={i} className={panel.compact ? 'py-1' : 'py-3'}>
        <dt className="font-medium break-words">{row.label}</dt>
        <dd className="text-text2 break-words">{row.value}</dd>
        {row.percent !== undefined && <progress className="w-full h-2" style={{ accentColor: accent }}
          aria-label={row.label} value={row.percent} max={100} />}
      </div>)}
    </dl>
  </aside>
}
