import {useState} from 'react'
import { useTranslation } from 'react-i18next'
import type {GradeResult} from '@engine/grading'
import {RichText} from '@renderer/lib/RichText'

export function WrittenReview({report}:{report:NonNullable<GradeResult['written']>}){
  const {i18n}=useTranslation()
  const l=(zh:string,en:string,es:string)=>i18n.language.startsWith('zh')?zh:i18n.language.startsWith('es')?es:en
  const [work,setWork]=useState('')
  const fmt=(x:number)=>Number(x.toFixed(2))
  const first=report.steps.findIndex(x=>x.earned<x.maximum)
  return <div data-written-review className="grid gap-3 rounded-xl border border-line p-4">
    <div className="t-headline">{l('分步评分','Step scores','Puntuación por pasos')}</div>
    {report.steps.map((s,i)=><div key={i} className="grid gap-1 border-t border-line pt-2">
      <div className="flex justify-between gap-3 t-ui"><span>{i+1}. {s.criterion}</span><span className={s.earned<s.maximum?'text-warning whitespace-nowrap':'text-success whitespace-nowrap'}>{fmt(s.earned)} / {fmt(s.maximum)}</span></div>
      {first===i && <span className="t-footnote text-warning">{l('首个失分点','First missed step','Primer fallo')}</span>}
      <div className="t-callout text-text2"><RichText text={s.comment}/></div>
    </div>)}
    {report.drill && <div className="grid gap-2 rounded-lg bg-sunken p-3">
      <strong>{l('针对性练习','Targeted practice','Práctica específica')}</strong>
      <RichText text={report.drill.prompt}/>
      <textarea className="min-h-20 rounded-lg bg-surface p-2" placeholder={l('先独立作答，再展开解析','Try it before opening the solution','Responde antes de ver la solución')} value={work} onChange={e=>setWork(e.target.value)}/>
      <details><summary className="cursor-pointer t-ui">{l('对照解析','Check solution','Ver solución')}</summary><RichText text={report.drill.solution}/></details>
    </div>}
  </div>
}
export function WrittenHistory({exams}:{exams:import('@shared/schema').ExamResult[]}){
  const {i18n}=useTranslation()
  const title=i18n.language.startsWith('zh')?'主观题批改记录':i18n.language.startsWith('es')?'Historial de corrección':'Written review history'
  const rows=exams.slice().reverse().flatMap(exam=>exam.items.flatMap((it,i)=>{
    if(!it.writtenReport) return []
    try{
      const v=JSON.parse(it.writtenReport)
      if(!Array.isArray(v?.steps)||!v.steps.every((s:Record<string,unknown>)=>s&&typeof s.criterion==='string'&&typeof s.comment==='string'&&Number.isFinite(s.earned)&&Number.isFinite(s.maximum))||
        (v.drill&&(typeof v.drill.prompt!=='string'||typeof v.drill.solution!=='string'))) return []
      return [<details key={exam.id+'-'+i} className="my-2 border-t border-line pt-2">
        <summary className="cursor-pointer t-callout">{new Date(exam.date).toLocaleString()} · #{i+1} · {Number((it.points*it.credit).toFixed(2))}/{it.points}</summary>
        {typeof v.question==='string'&&<div className="my-2"><RichText text={v.question}/></div>}
        {typeof v.response==='string'&&<div className="my-2 rounded-lg bg-sunken p-3 whitespace-pre-wrap"><RichText text={v.response}/></div>}
        <WrittenReview report={v}/>
      </details>]
    }catch{return []}
  }))
  return rows.length?<details data-written-history className="mt-5 rounded-xl bg-surface p-4"><summary className="cursor-pointer t-headline">{title} · {rows.length}</summary>{rows}</details>:null
}