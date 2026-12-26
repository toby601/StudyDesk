import { noteLink, type Knowledge, type NoteRef } from '@shared/knowledge'
import { KnowledgePanel } from './Knowledge'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FileText, ChevronRight, FolderSync, RefreshCw, NotebookPen, ArrowDownToLine, ArrowUpFromLine, Undo2 } from 'lucide-react'
import { navigate, useNav } from '../router'
import { sampleLabel } from '@renderer/lib/sample'
import { Button, Dialog, toast, CourseIcon } from '@renderer/design'
import { api } from '@renderer/lib/api'
import { useRpc } from '@renderer/lib/useRpc'

export function NoteWorkspace({ collapsed }: { collapsed: boolean }) {
  const { t } = useTranslation('settings')
  const [visible, show] = useState(false)
  const [locked, lock] = useState(false)
  const { data } = useRpc('extensions.list', undefined, { skip: !visible })
  const label = t('plugins.notes')
  return <>
    <button type="button" aria-label={label} title={label} onClick={() => show(true)}
      className={`no-drag flex h-8 w-full items-center gap-2.5 rounded-[10px] text-text2 hover:bg-fill1 hover:text-text t-ui ${collapsed ? 'justify-center px-0' : 'px-2.5'}`}>
      <span className="grid w-[18px] place-items-center"><NotebookPen size={15}/></span>{!collapsed && label}
    </button>
    <Dialog open={visible} title={label} size="xl" onClose={() => locked ? toast.error(t('plugins.finishNote')) : show(false)}>
      <CourseNote close={() => show(false)} onLock={lock} plugins={data?.filter(item => item.enabled && item.noteTransform) ?? []}/>
    </Dialog>
  </>
}

export function CourseNote({ plugins, onLock, close }: { close?: () => void; onLock?: (locked: boolean) => void; plugins: { id: string; command: string }[] }) {
  const { t } = useTranslation('settings')
  const { data } = useRpc('courses.list', undefined)
  const [id, setId] = useState('')
  const [title, setTitle] = useState('Home')
  const [query, setQuery] = useState('')
  const [titles, setTitles] = useState<string[]>([])
  const [mode, setMode] = useState<'edit' | 'search' | 'graph' | 'all'>('edit')
  const [search, setSearch] = useState('')
  const [index, setIndex] = useState<Knowledge>()
  const [pending, setPending] = useState(false)
  const editor = useRef<HTMLTextAreaElement>(null)
  const [folder, setFolder] = useState<{ path: string; conflicts: string[] } | null>(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState<{ text: string; undo: boolean }>()
  const [draft, setDraft] = useState('')
  const [source, setSource] = useState('')
  const [plugin, setPlugin] = useState('')
  const [compare, setCompare] = useState(false)
  const [disk, setDisk] = useState<string>()
  const [versions, setVersions] = useState<{ file: string; time: number }[]>()
  const dirty = disk !== undefined || (!!saved && draft !== saved.text)
  useEffect(() => {
    if (!dirty || !folder || !id) return
    const hold = () => { void api.invoke('notes.folder', { id, action: 'editing' }).catch(() => {}) }
    hold()
    const timer = setInterval(hold, 4000)
    return () => clearInterval(timer)
  }, [dirty, id, !!folder])
  useEffect(() => { onLock?.(busy || dirty) }, [busy, dirty, onLock])
  useEffect(() => {
    if (api.remote || !id || dirty || busy || failed) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout>
    async function poll() {
      try {
        const result = await api.invoke('notes.folder', { id, action: 'sync' })
        if (cancelled) return
        setFolder(result)
        if (!result) return
        const view = await api.invoke('notes.view', { id, title })
        if (cancelled) return
        setTitles(view.titles)
        reset(view)
        timer = setTimeout(poll, 2500)
      } catch (e) {
        if (!cancelled) { setFailed(true); toast.error((e as Error).message) }
      }
    }
    void poll()
    return () => { cancelled = true; clearTimeout(timer) }
  }, [id, title, dirty, busy, failed])
  function connect(action: 'connect' | 'disconnect') {
    void perform(async () => {
      setVersions(undefined)
      setFolder(await api.invoke('notes.folder', { id, action }))
      setFailed(false)
    })
  }
  const queryText = mode === 'search' ? search : ''
  useEffect(() => {
    if (api.remote) return
    let stale = false
    let timer: ReturnType<typeof setTimeout>
    let revision = 0
    function refresh() {
      const job = ++revision
      clearTimeout(timer)
      setPending(true)
      timer = setTimeout(() => {
        void api.invoke('notes.knowledge', { query: queryText }).then(value => {
          if (!stale && job === revision) setIndex(value)
        }).catch(e => {
          if (!stale && job === revision) { setIndex(undefined); toast.error(e.message) }
        }).finally(() => { if (!stale && job === revision) setPending(false) })
      }, queryText ? 160 : 30)
    }
    refresh()
    const off = api.on('progress.changed', refresh)
    const courses = api.on('courses.changed', refresh)
    return () => { stale = true; clearTimeout(timer); off(); courses() }
  }, [queryText, saved?.text, id, title])
  const current = index?.nodes.findIndex(n => n.id === id && n.title === title) ?? -1
  const visit = (note: NoteRef) => open(note.id, note.title)
  function insert(note: NoteRef) {
    const box = editor.current
    if (!box) return
    const start = box.selectionStart
    const link = noteLink(id, note)
    setDraft(draft.slice(0, start) + link + draft.slice(box.selectionEnd))
    requestAnimationFrame(() => { box.focus(); box.setSelectionRange(start + link.length, start + link.length) })
  }
  const active = plugins.find(p => p.id === plugin)
  const select = 'w-full min-w-0 rounded-lg border border-line bg-field p-2'
  async function perform(fn: () => Promise<void>) {
    setBusy(true)
    try { await fn() } catch (e) { toast.error((e as Error).message) }
    finally { setBusy(false) }
  }
  function reset(value: { text: string; undo: boolean }) {
    setDisk(undefined)
    setSaved(value)
    setDraft(value.text)
    setCompare(false)
    setSource('')
  }
  function open(course: string, name = 'Home') {
    void perform(async () => {
      const view = await api.invoke('notes.view', { id: course, title: name })
      setTitles(view.titles)
      setVersions(undefined)
      setMode('edit')
      setTitle(name)
      setQuery('')
      if (course !== id) { setFolder(null); setFailed(false) }
      setId(course)
      reset(view)
    })
  }
  function preview(text: string, origin: string) {
    if (text === saved?.text) { toast.success(t('plugins.sameNote')); return }
    setDraft(text)
    setSource(origin)
    setCompare(true)
  }
  function file(action: 'import' | 'export') {
    if (!saved) return
    void perform(async () => {
      const value = await api.invoke('notes.file', { title, id, action, expected: saved.text })
      if (!value) return
      if (action === 'export') toast.success(t('data.exported'))
      else preview(value.text, t(value.tracked ? 'plugins.trackedNote' : 'plugins.plainNote'))
    })
  }
  function change(undo: boolean) {
    if (!saved) return
    void perform(async () => {
      const expected = saved.text
      reset(await api.invoke('notes.change', undo ? { title, id, expected, action: 'undo' } : { title, id, expected, action: 'apply', text: draft }))
      const view = await api.invoke('notes.view', { id, title })
      setTitles(view.titles)
      toast.success(t(undo ? 'plugins.undone' : 'plugins.savedNote'))
    })
  }
  const started = useRef(false)
  useEffect(() => {
    if (started.current || !close || !data?.length || busy || id || mode !== 'edit' || api.remote) return
    started.current = true
    const route = useNav.getState().route
    if ((route.name === 'course' || route.name === 'study') && data.some(c => c.id === route.id)) open(route.id)
  }, [data, close, busy, id, mode])
  if (api.remote) return null
  return <div className="note-workspace space-y-4">
    <KnowledgePanel close={close} mode={mode} setMode={setMode} data={index} current={current} disabled={busy || dirty}
      pending={pending} search={search} setSearch={setSearch} visit={visit}/>
    {mode === 'edit' && <>
    {!saved && <section className="note-picker">
      <h3 className="t-headline">{t('plugins.chooseCourse')}</h3>
      <div className="note-courses">
        {data?.map(c => <button key={c.id} type="button" disabled={busy} onClick={() => open(c.id)}>
          <CourseIcon icon={c.icon} hue={c.hue} size={36} title={c.title} radius={10} />
          <span className="min-w-0 flex-1 truncate">{sampleLabel(c.id, c.title)}</span><ChevronRight size={16}/>
        </button>)}
      </div>
      {data?.length === 0 && <Button onClick={() => { close?.(); navigate({ name: 'create' }) }}>{t('common:nav.newCourse')}</Button>}
    </section>}
    {saved && <div className="note-layout">
    <aside className="note-index">
    <select className={select} aria-label={t('plugins.chooseCourse')} value={id} disabled={busy || dirty}
      onChange={event => open(event.target.value)}>
      <option disabled value="">{t('plugins.chooseCourse')}</option>
      {data?.map(course => <option key={course.id} value={course.id}>{sampleLabel(course.id, course.title)}</option>)}
    </select>
      <div className="flex gap-2 items-center">
        <input className={select} value={query} maxLength={80} disabled={dirty || busy}
          aria-label={t('plugins.findNote')} placeholder={t('plugins.findNote')} onChange={e => setQuery(e.target.value)}/>
        <Button size="md" disabled={busy || dirty || !query.trim() || titles.includes(query.trim())}
          onClick={() => open(id, query.trim())}>{t('plugins.newNote')}</Button>
      </div>
      <div className="note-list">
        {titles.filter(name => name.toLowerCase().includes(query.trim().toLowerCase())).map(name =>
          <button key={name} type="button" disabled={busy || dirty} aria-pressed={name === title}
            className="note-entry"
            onClick={() => open(id, name)}><FileText size={15}/><span>{name}</span></button>)}
      </div>
      <p className="t-footnote text-text2">{t('plugins.noteHint')}</p>
    </aside>
    <section className="note-paper space-y-3">
      <h3 className="t-title2 break-words">{title} {!titles.includes(title) && <small>{t('plugins.pendingNote')}</small>}</h3>
      {disk !== undefined && <section className="space-y-2">
        <div className="note-compare">
          {[saved.text, disk].map((text, i) => <div key={i}>
            <h4 className="font-medium mb-2">{t(i ? 'plugins.externalCopy' : 'plugins.noteBefore')}</h4>
            <pre dir="auto">{text}</pre>
            <Button size="md" disabled={busy} onClick={() => setDraft(text)}>{t('plugins.useCopy')}</Button>
          </div>)}
        </div>
        <h4>{t('plugins.mergeResult')}</h4>
      </section>}
      {!compare && index && <select className={select + ' t-footnote'} value="" aria-label={t('plugins.kbInsert')} disabled={busy}
        onChange={e => insert(index.nodes[Number(e.target.value)])}>
        <option disabled value="">{t('plugins.kbInsert')}</option>
        {index.nodes.map((n, i) => i !== current && <option key={i} value={i}>{n.title} · {n.course} ({n.id})</option>)}
      </select>}
      {!compare && <textarea ref={editor} className={select + ' note-text resize-y'} disabled={busy}
        aria-label={t('plugins.noteBody')} placeholder={t('plugins.noteBody')} value={draft}
        onChange={e => setDraft(e.target.value)} />}
      {!dirty && index && [0, 1].map(i => {
        const refs = index.edges.filter(e => e[i] === current).map(e => index.nodes[e[1 - i]])
        const missing = i ? [] : index.missing.filter(m => m.from === current)
        return !!(refs.length || missing.length) && <div key={i} className="flex flex-wrap gap-2 items-center t-footnote">
          <span className="text-text2">{t(i ? 'plugins.backlinks' : 'plugins.outlinks')}</span>
          {refs.map(n => <button type="button" key={JSON.stringify([n.id, n.title])} disabled={busy} className="underline break-all"
            onClick={() => visit(n)}>{n.title}{n.id !== id && ' · ' + n.course + ' (' + n.id + ')'}</button>)}
          {missing.map(m => <button type="button" key={m.label} disabled={busy || !m.local} className="break-all"
            onClick={() => open(id, m.label)}>{m.local ? '+ ' : '⚠︎ '}{m.label}</button>)}
        </div>
      })}
      {compare && <section className="space-y-2">
        <strong>{source}</strong>
        <div className="note-compare">
          {[saved.text, draft].map((text, i) => <div key={i}>
            <h4 className="font-medium mb-2">{t(i ? 'plugins.noteAfter' : 'plugins.noteBefore')}</h4>
            <pre dir="auto">{text || t('plugins.emptyNote')}</pre>
          </div>)}
        </div>
        <p className="t-footnote text-text2">{t('plugins.reviewNote')}</p>
      </section>}
      <div className="note-actions">
        {dirty ? <>
          {disk !== undefined ? <Button size="md" variant="primary" disabled={busy || !draft} onClick={() => void perform(async () => {
            setFolder(await api.invoke('notes.merge', { id, title, expected: saved.text, disk, text: draft }))
            reset(await api.invoke('notes.view', { id, title }))
            setVersions(undefined)
          })}>{t('plugins.applyMerge')}</Button> : <Button variant="primary" size="md" disabled={busy} onClick={() => compare ? change(false) : preview(draft, t('plugins.noteBody'))}>
            {t(compare ? 'plugins.applyNote' : 'plugins.previewNote')}</Button>}
          {compare && <Button size="md" disabled={busy} onClick={() => setCompare(false)}>{t('plugins.editNote')}</Button>}
          <Button size="md" variant="ghost" disabled={busy} onClick={() => reset(saved)}>{t('plugins.cancelNote')}</Button>
        </> : <>
          <Button size="md" icon={<ArrowDownToLine size={16} />} disabled={busy} onClick={() => file('import')}>{t('plugins.importNote')}</Button>
          <Button size="md" icon={<ArrowUpFromLine size={16} />} disabled={busy} onClick={() => file('export')}>{t('plugins.exportNote')}</Button>
          {saved.undo && <Button size="md" icon={<Undo2 size={16} />} disabled={busy} onClick={() => change(true)}>{t('plugins.undoNote')}</Button>}
          <Button size="md" variant="ghost" icon={<RefreshCw size={15} />} disabled={busy} onClick={() => open(id, title)}>{t('plugins.reloadNote')}</Button>
        </>}
      </div>
      {!dirty && <section className="note-sync">
        <div className="min-w-0">
          <h4 className="font-medium">{t(failed ? 'plugins.syncFailed' : folder ? 'plugins.syncActive' : 'plugins.syncTitle')}</h4>
          <p className="text-text2 t-footnote">{folder?.path || t('plugins.syncHint')}</p>
          {!!folder?.conflicts.length && <p role="alert" className="font-medium t-footnote">{t('plugins.syncConflict')} {folder.conflicts.join(' · ')}</p>}
        </div>
        <Button size="md" icon={<FolderSync size={16} />} disabled={busy} onClick={() => connect(folder || failed ? 'disconnect' : 'connect')}>
          {t(folder || failed ? 'plugins.disconnect' : 'plugins.connect')}
        </Button>
      </section>}
      {!dirty && folder && !failed && <div className="flex flex-wrap gap-2 items-center">
        {folder.conflicts.includes(title) && <Button variant="primary" size="md" disabled={busy} onClick={() => void perform(async () => {
          setDisk(await api.invoke('notes.snapshot', { id, title }))
        })}>{t('plugins.compareCopies')}</Button>}
        <Button size="md" disabled={busy} onClick={() => void perform(async () => {
          setVersions(await api.invoke('notes.versions', { id, title }))
        })}>{t('plugins.noteHistory')}</Button>
        {versions && (versions.length ? <select className={select} aria-label={t('plugins.pickVersion')} value="" disabled={busy}
          onChange={e => {
            const version = e.target.value
            void perform(async () => preview(await api.invoke('notes.snapshot', { id, title, version }), t('plugins.noteHistory')))
          }}>
          <option disabled value="">{t('plugins.pickVersion')}</option>
          {versions.map((v, i) => <option value={v.file} key={v.file}>{i + 1} · {new Date(v.time).toLocaleString()}</option>)}
        </select> : <span className="t-footnote">{t('plugins.noVersions')}</span>)}
      </div>}
      {!dirty && plugins.length > 0 && <div className="space-y-2 rounded-xl bg-fill1 p-3">
        <select className={select} aria-label={t('plugins.chooseTransform')} disabled={busy} value={active?.id ?? ''}
          onChange={e => setPlugin(e.target.value)}>
          <option disabled value="">{t('plugins.chooseTransform')}</option>
          {plugins.map(p => <option key={p.id} value={p.id}>{p.command} · {p.id}</option>)}
        </select>
        <p className="t-footnote text-text2">{t('plugins.onceHint')}</p>
        <Button size="md" disabled={busy || !active || !saved.text} onClick={() => active && void perform(async () => {
          preview(await api.invoke('notes.suggest', { title, id, plugin: active.id, expected: saved.text }), active.command)
        })}>{t('plugins.allowOnce')}</Button>
      </div>}
    </section>
    </div>}
    </>}
  </div>
}
