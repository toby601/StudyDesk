import { openCourseSource } from '@renderer/screens/documents/lib'
import { ClaimCheck } from './ClaimCheck'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '@renderer/lib/api'

import type { DocumentPageText } from '@shared/documents'
import { OtherPageSearch } from './OtherPageSearch'
import { compareQuote } from './compareQuote'

export function QuoteCheck({packId,sourceId,page}:{packId:string;sourceId:string;page:number}) {
  const {t}=useTranslation('chat')
  const [open,setOpen]=useState(false)
  const [pages,setPages]=useState<DocumentPageText[]>()
  const text = pages?.find(p => p.number === page)?.text ?? (pages ? '' : undefined)
  const [quote,setQuote]=useState('')
  useEffect(()=>{
    if(!open) return
    let active=true
    setPages(undefined)
    api.invoke('documents.open',{ref:{kind:'source',packId,sourceId}}).then(doc=>{
      if(active) setPages(doc.pages)
    }).catch(()=>{if(active)setPages([])})
    return ()=>{active=false}
  },[open,packId,sourceId,page])
  const result=open && text && quote.trim() ? compareQuote(text,quote) : undefined
  return <details onToggle={e=>setOpen(e.currentTarget.open)} className="t-footnote">
    <summary>{t('quoteCheck.open',{n:page})}</summary>
    {open && <div className="mt-2">
      <label>{t('quoteCheck.input')}<textarea className="block w-full" maxLength={2000} value={quote} onChange={e=>setQuote(e.target.value)}/></label>
      <div role="status">{text===undefined ? t('quoteCheck.loading') : !text ? t('quoteCheck.empty') : result ? t('quoteCheck.'+result.status) : null}</div>
      {result?.status === 'ambiguous' && <>
        <ol className="my-2 list-decimal space-y-1 pl-5">
          {result.snippets.map((snippet, i) => <li key={i} className="whitespace-pre-wrap break-words">
            {snippet.map((part, j) => part.matched
              ? <mark key={j} className="rounded-sm bg-accent-wash font-semibold text-text">{part.text}</mark>
              : part.text)}
          </li>)}
        </ol>
        {result.hasMore && <p>{t('quoteCheck.moreMatches', { limit: result.snippets.length })}</p>}
      </>}
      {result?.parts.map((part,i)=><p key={i} className="whitespace-pre-wrap">{i===1 && result.status==='split' ? t('quoteCheck.omitted')+' ' : ''}{part}</p>)}
      {pages && pages.length > 1 && quote.trim() && (!text || result?.status === 'missing') &&
        <OtherPageSearch key={JSON.stringify([packId, sourceId, page, quote])}
          pages={pages} citedPage={page} quote={quote} onOpen={n => openCourseSource(packId, sourceId, n)} />}
      {text && <ClaimCheck text={text} courseID={packId} />}
      <button type="button" className="mt-2 text-accent underline" onClick={() => openCourseSource(packId, sourceId, page)}>
        {t('claimCheck.openPage')}
      </button>
    </div>}
  </details>
}
