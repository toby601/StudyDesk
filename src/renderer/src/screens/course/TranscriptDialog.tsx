import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { bestCitationMatch } from '@engine/assistant/citations'
import type { TutorTranscript } from '@shared/ipc/courses'
import type { Pack } from '@shared/schema'
import { Button, Dialog, Spinner, TextField } from '@renderer/design'
import { api } from '@renderer/lib/api'
import { RichText } from '@renderer/lib/RichText'
import { navigate } from '@renderer/app/router'
import { resolveTranscriptFigures } from './resolveTranscriptFigures'
import { searchTranscripts } from './searchTranscripts'
import { followUpSelection } from './followUpSelection'
import { openCourseSource } from '../documents/lib'

export function TranscriptDialog({pack, onClose}: {pack:Pack; onClose:()=>void}) {
  const {t} = useTranslation('course')
  const [threads,setThreads] = useState<TutorTranscript[]>()
  const [query,setQuery] = useState('')
  const results = useMemo(() => searchTranscripts(threads ?? [], query), [threads, query])
  const [error,setError] = useState('')
  const [target,setTarget] = useState<{threadId:string; index:number}>()
  const [question,setQuestion] = useState('')
  const [sending,setSending] = useState(false)
  const pending = useRef(false)

  async function sendFollowUp(selection: string) {
    const text = question.trim()
    if (!text || !selection || pending.current) return
    pending.current = true
    setSending(true)
    setError('')
    try {
      const context = {courseID:pack.id, screen:'transcript', selection}
      const next = await api.invoke('chat.newThread',{context})
      await api.invoke('chat.send',{threadId:next.id, text, context})
      onClose()
      navigate({name:'chat', conversation:next.id})
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      pending.current = false
      setSending(false)
    }
  }

  useEffect(() => {
    if (api.remote) { setThreads([]); return }
    let active = true
    api.invoke('courses.transcripts',{id:pack.id}).then(
      rows => { if (active) setThreads(rows.map(thread => resolveTranscriptFigures(thread, pack.sources))) },
      e => { if (active) setError(String(e)) }
    )
    return () => { active = false }
  },[pack.id, pack.sources])
  return <Dialog open onClose={() => { if (!pending.current) onClose() }} title={t('transcripts.title')} size="lg">
    {error && <p role="alert">{error}</p>}
    {!error && !threads && <Spinner />}
    {threads?.length === 0 && <p>{t('transcripts.empty')}</p>}
    {!!threads?.length && <TextField type="search" aria-label={t('transcripts.search')}
      placeholder={t('transcripts.search')} value={query} onChange={e => setQuery(e.target.value)} />}
    {!!threads?.length && !results.length && <p role="status" className="mt-3">{t('transcripts.noMatches')}</p>}
    {results.map(({thread,hit}) => <details key={thread.id} className="border-b border-line py-3">
      <summary className="cursor-pointer font-medium">{thread.title}
        {hit && <span className="block t-footnote font-normal text-text2 break-words">
          {hit.before}<mark>{hit.match}</mark>{hit.after}
        </span>}
      </summary>
      {thread.messages.map((m,i) => <section key={i} className="mt-4">
        <p className="t-footnote text-text2">{t('transcripts.'+m.role)}</p>
        <RichText text={m.text} />
        {m.followUpExcerpt && <details className="mt-2 t-footnote text-text2">
          <summary className="cursor-pointer">{t('transcripts.excerpt')}</summary>
          <p className="whitespace-pre-wrap break-words">{m.followUpExcerpt}</p>
        </details>}
        {m.citations.map((c,j) => {
          const source = c.sourceID ? pack.sources.find(s => s.id === c.sourceID) : bestCitationMatch(c.title,[pack])?.source
          return source && <button type="button" key={j} className="mr-3 mt-1 text-accent underline" onClick={() => {
            onClose()
            openCourseSource(pack.id, source.id, c.page)
          }}>{c.title}{c.page ? ' 路 p. '+c.page : ''}</button>
        })}
        {m.role === 'assistant' && m.text.trim() && (
          target?.threadId === thread.id && target.index === i
            ? <form className="mt-3 grid gap-2" onSubmit={e => { e.preventDefault(); void sendFollowUp(followUpSelection(thread,i)) }}>
                <details className="t-footnote text-text2">
                  <summary className="cursor-pointer">{t('transcripts.excerpt')}</summary>
                  <p className="whitespace-pre-wrap break-words">{followUpSelection(thread,i)}</p>
                </details>
                <label className="grid gap-1">{t('transcripts.question')}
                  <textarea autoFocus required disabled={sending} value={question} maxLength={8000}
                    className="rounded-lg border border-line p-2 text-text" onChange={e => setQuestion(e.target.value)} />
                </label>
                <div className="flex gap-2">
                  <Button type="submit" variant="primary" disabled={!question.trim() || sending}>{t('transcripts.start')}</Button>
                  <Button type="button" disabled={sending} onClick={() => { setTarget(undefined); setQuestion('') }}>{t('common:actions.cancel')}</Button>
                </div>
              </form>
            : <Button size="sm" variant="ghost" disabled={sending} onClick={() => {
                setTarget({threadId:thread.id,index:i}); setQuestion(''); setError('')
              }}>{t('transcripts.followUp')}</Button>
        )}
      </section>)}
    </details>)}
  </Dialog>
}
