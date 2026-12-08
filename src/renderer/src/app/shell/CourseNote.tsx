import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowDownToLine, ArrowUpFromLine, Undo2 } from 'lucide-react'
import { Button, toast } from '@renderer/design'
import { api } from '@renderer/lib/api'
import { useRpc } from '@renderer/lib/useRpc'

export function CourseNote({ plugins }: { plugins: { id: string; command: string }[] }) {
  const { t } = useTranslation('settings')
  const { data } = useRpc('courses.list', undefined)
  const [id, setId] = useState('')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState<{ text: string; undo: boolean }>()
  const [draft, setDraft] = useState('')
  const [source, setSource] = useState('')
  const [plugin, setPlugin] = useState('')
  const [compare, setCompare] = useState(false)
  const dirty = !!saved && draft !== saved.text
  const active = plugins.find(p => p.id === plugin)
  const select = 'w-full min-w-0 rounded-lg border border-line bg-field p-2'
  async function perform(fn: () => Promise<void>) {
    setBusy(true)
    try { await fn() } catch (e) { toast.error((e as Error).message) }
    finally { setBusy(false) }
  }
  function reset(value: { text: string; undo: boolean }) {
    setSaved(value)
    setDraft(value.text)
    setCompare(false)
    setSource('')
  }
  function open(course: string) {
    void perform(async () => {
      const view = await api.invoke('notes.view', { id: course })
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
      const value = await api.invoke('notes.file', { id, action, expected: saved.text })
      if (!value) return
      if (action === 'export') toast.success(t('data.exported'))
      else preview(value.text, t(value.tracked ? 'plugins.trackedNote' : 'plugins.plainNote'))
    })
  }
  function change(undo: boolean) {
    if (!saved) return
    void perform(async () => {
      const expected = saved.text
      reset(await api.invoke('notes.change', undo ? { id, expected, action: 'undo' } : { id, expected, action: 'apply', text: draft }))
      toast.success(t(undo ? 'plugins.undone' : 'plugins.savedNote'))
    })
  }
  return <div className="space-y-3">
    <p className="text-text2 t-footnote">{t('plugins.noteHint')}</p>
    <select className={select} aria-label={t('plugins.chooseCourse')} value={id} disabled={busy || dirty}
      onChange={event => open(event.target.value)}>
      <option disabled value="">{t('plugins.chooseCourse')}</option>
      {data?.map(course => <option key={course.id} value={course.id}>{course.title}</option>)}
    </select>
    {saved && <>
      {!compare && <textarea className={select + ' min-h-40 resize-y leading-relaxed'} disabled={busy}
        aria-label={t('plugins.noteBody')} placeholder={t('plugins.noteBody')} value={draft}
        onChange={e => setDraft(e.target.value)} />}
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
      <div className="flex flex-wrap items-center gap-2">
        {dirty ? <>
          <Button size="md" disabled={busy} onClick={() => compare ? change(false) : preview(draft, t('plugins.noteBody'))}>
            {t(compare ? 'plugins.applyNote' : 'plugins.previewNote')}</Button>
          {compare && <Button size="md" disabled={busy} onClick={() => setCompare(false)}>{t('plugins.editNote')}</Button>}
          <Button size="md" variant="ghost" disabled={busy} onClick={() => reset(saved)}>{t('plugins.cancelNote')}</Button>
        </> : <>
          <Button size="md" disabled={busy} onClick={() => file('import')}><ArrowDownToLine size={15}/>{t('plugins.importNote')}</Button>
          <Button size="md" disabled={busy} onClick={() => file('export')}><ArrowUpFromLine size={15}/>{t('plugins.exportNote')}</Button>
          {saved.undo && <Button size="md" disabled={busy} onClick={() => change(true)}><Undo2 size={15}/>{t('plugins.undoNote')}</Button>}
          <Button size="md" variant="ghost" disabled={busy} onClick={() => open(id)}>{t('plugins.reloadNote')}</Button>
        </>}
      </div>
      {!dirty && plugins.length > 0 && <div className="space-y-2 rounded-xl bg-fill1 p-3">
        <select className={select} aria-label={t('plugins.chooseTransform')} disabled={busy} value={active?.id ?? ''}
          onChange={e => setPlugin(e.target.value)}>
          <option disabled value="">{t('plugins.chooseTransform')}</option>
          {plugins.map(p => <option key={p.id} value={p.id}>{p.command} · {p.id}</option>)}
        </select>
        <p className="t-footnote text-text2">{t('plugins.onceHint')}</p>
        <Button size="md" disabled={busy || !active || !saved.text} onClick={() => active && void perform(async () => {
          preview(await api.invoke('notes.suggest', { id, plugin: active.id, expected: saved.text }), active.command)
        })}>{t('plugins.allowOnce')}</Button>
      </div>}
    </>}
  </div>
}
