import { extensionCatalog } from '@shared/extensionCatalog'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, toast } from '@renderer/design'
import { api } from '@renderer/lib/api'
import { useRpc } from '@renderer/lib/useRpc'
import { useNav } from '../router'
import { registerCommands } from './paletteStore'

const refresh = 'studydesk-extensions-changed'
const invoke = (id: string, event: 'command' | 'navigation') =>
  api.invoke('extensions.run', { id, event, page: useNav.getState().route.name })

export function ExtensionSettings() {
  const { t } = useTranslation('settings')
  const { data, reload } = useRpc('extensions.list', undefined)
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
      if (action === 'catalog') setSelected(id)
      if (action === 'remove') setSelected('')
      await reload()
      window.dispatchEvent(new Event(refresh))
    } catch (error) { toast.error((error as Error).message) }
    finally { if (action === 'online') setFetching(false) }
  }
  return <div className="basis-full space-y-3 border-t border-line pt-4">

    {!selected && <div className="rounded-xl bg-fill1 p-3">
      <Button size="md" loading={fetching} onClick={() => void refreshOnline()}>
        {online ? t('plugins.refresh') : t('plugins.online')}
      </Button>
      {online?.map(entry => {
        const current = data?.find(item => item.id === entry.id)
        const installed = !!current?.version && current.version.localeCompare(entry.version, 'en', { numeric: true }) >= 0
        return <div key={entry.id} className="flex flex-wrap items-center gap-3 border-b border-line py-3">
          <div className="min-w-40 flex-1">
            <strong>{entry.command}</strong> · v{entry.version}
            <p className="text-text2">{entry.description}</p>
            <p className="t-footnote text-text3">{entry.events.length ? t('data.jsNavigation') : t('data.jsStorage')}
              {entry.permissions.map(key => ' · ' + t(('data.field_' + key) as 'data.field_notes'))}</p>
          </div>
          <Button size="md" disabled={!data || fetching || installed} onClick={() => void manage('online', entry.id, undefined, entry.sha256)}>
            {installed ? t('plugins.installed') : current ? t('plugins.upgrade') : t('plugins.install')}
          </Button>
        </div>
      })}
    </div>}
    {!selected && <details className="rounded-xl bg-fill1 p-3">
      <summary className="cursor-pointer font-medium">{t('plugins.catalog')}</summary>
      {extensionCatalog.map(entry => {
        const installed = data?.some(item => item.id === entry.id)
        return <div key={entry.id} className="flex flex-wrap items-center gap-3 border-b border-line py-3">
          <div className="min-w-40 flex-1">
            <strong>{entry.command}</strong> · v{entry.version}
            <p className="text-text2">{entry.description}</p>
            <p className="t-footnote text-text3">{entry.events.length ? t('data.jsNavigation') : t('data.jsStorage')}
              {entry.permissions.map(key => ' · ' + t(('data.field_' + key) as 'data.field_notes'))}</p>
          </div>
          <Button size="md" disabled={!data || installed} onClick={() => void manage('catalog', entry.id)}>
            {installed ? t('plugins.installed') : t('plugins.install')}
          </Button>
        </div>
      })}
    </details>}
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
    {selected ? <Button size="md" onClick={() => setSelected('')}>{t('plugins.back')}</Button>
      : <Button size="md" onClick={() => void manage('install')}>{t('data.jsInstall')}</Button>}
    {data?.filter(item => !selected || selected === item.id).map(item => <div className="flex flex-wrap items-center gap-2" key={item.id}>
      <div className="flex-1 min-w-40 break-all">
        <div>{item.command} · {item.id}{item.version && ' · v' + item.version}</div>
        <div className="t-footnote text-text3">{item.events.length ? t('data.jsNavigation') : t('data.jsStorage')}</div>
      </div>
      {!selected && <Button size="md" onClick={() => setSelected(item.id)}>{t('plugins.details')}</Button>}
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
