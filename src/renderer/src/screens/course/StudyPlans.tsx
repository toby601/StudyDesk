import {useCourseData} from '../study/data'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Dialog, TextArea, TextField, toast } from '@renderer/design'
import { api } from '@renderer/lib/api'
import {calendar,localDay} from '@shared/planCalendar'
import { navigate } from '@renderer/app/router'
import type { Pack } from '@shared/schema/pack'

export function StudyPlans({pack}:{pack:Pack}) {
  const { i18n }=useTranslation()
  const l=(zh:string,en:string,es:string)=>i18n.language.startsWith('zh')?zh:i18n.language.startsWith('es')?es:en
  const plans=pack.studyPlans??[]
  const active=plans.find(p=>p.id===pack.activePlan)
  const [dialog,setDialog]=useState<'new'|'edit'|'remove'|null>(null)
  const [title,setTitle]=useState('')
  const [ids,setIds]=useState<string[]>([])
  const [deadline,setDeadline]=useState('')
  const [daily,setDaily]=useState('60')
  const [gaps,setGaps]=useState<string[]>([])
  const {data}=useCourseData(pack.id)
  const [today,setToday]=useState(()=>localDay())
  useEffect(()=>{
    const refresh=()=>setToday(localDay())
    const timer=setInterval(refresh,60000)
    window.addEventListener('focus',refresh)
    return ()=>{clearInterval(timer);window.removeEventListener('focus',refresh)}
  },[])
  const schedule=active&&data?calendar(active,pack.skills,data.progress,today):undefined
  const fill=async(gap:string)=>{
    if(!active||busy)return
    setBusy(true)
    try{
      const result=await api.invoke('generation.extend',{packId:pack.id,instruction:gap,gapPlanId:active.id})
      navigate({name:'run',id:result.runId})
    } catch(e){toast.warning((e as Error).message)} finally {setBusy(false)}
  }
  const [goal,setGoal]=useState('')
  const [advice,setAdvice]=useState<{reason:string;gaps:string[]}>()
  const [thinking,setThinking]=useState(false)
  const version=useRef(0)
  const close=()=>{version.current++;setThinking(false);setDialog(null)}
  const suggest=async()=>{
    const request=++version.current
    setThinking(true)
    try {
      const result=await api.invoke('generation.suggestPlan',{id:pack.id,goal:goal.trim()+(deadline?' Exam date '+deadline+'; daily maximum '+daily+' minutes.':''),language:i18n.language})
      if(request!==version.current) return
      setIds(result.skills)
      setGaps(result.gaps)
      if(result.skills.length||result.gaps.length) {
        if(!title.trim()) setTitle(result.title)
      }
      setAdvice(result)
    } catch(e) { if(request===version.current) toast.warning((e as Error).message || l('请重试','Try again','Inténtalo de nuevo')) }
    finally { if(request===version.current) setThinking(false) }
  }
  const [busy,setBusy]=useState(false)
  const open=(edit:boolean)=>{
    setDeadline(edit?active?.deadline??'':'')
    setDaily(String(edit?active?.daily??60:60))
    setGaps(edit?active?.gaps??[]:[])
    setGoal(edit && active?active.summary??'':'')
    setAdvice(undefined)
    setTitle(edit && active?active.title:'')
    setIds(edit && active?active.skillIDs.filter(id=>pack.skills.some(s=>s.id===id)):[])
    setDialog(edit?'edit':'new')
  }
  const apply=async(action:'save'|'switch'|'remove',planId?:string)=>{
    setBusy(true)
    try {
      await api.invoke('course.studyPlan',{id:pack.id,action,planId,...(action==='save'?{title:title.trim(),skills:ids,goal:goal.trim(),deadline:deadline||undefined,daily:deadline?Number(daily):undefined,gaps}:{})})
      setDialog(null)
    } catch { toast.warning(l('未保存，请重新打开课程后重试','Could not save. Reopen the course.','No se pudo guardar. Abre el curso de nuevo.')) }
    finally { setBusy(false) }
  }
  const remove=dialog==='remove'
  const invalid=!!deadline&&(deadline<=localDay()||!Number.isInteger(+daily)||+daily<1||+daily>1440)||(!ids.length&&!gaps.length)||!title.trim()||plans.some(p=>p.title===title.trim() && !(dialog==='edit'&&p===active))
  return <div className="mb-4 flex flex-wrap items-center gap-2">
    <label className="flex min-w-0 items-center gap-2 t-callout text-text2">{l('学习计划','Study plan','Plan')}
      <select className="min-w-0 max-w-56 rounded-lg border border-line bg-transparent px-3 py-2 text-text" disabled={busy} value={active?.id??''} onChange={e=>void apply('switch',e.target.value||undefined)}>
        <option value="">{l('全部章节','All topics','Todos los temas')}</option>
        {plans.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}
      </select>
    </label>
    <Button disabled={busy||!pack.skills.length} onClick={()=>open(false)}>{l('新建计划','New plan','Nuevo plan')}</Button>
    {active && <>
      <Button disabled={busy} onClick={()=>open(true)}>{l('编辑','Edit','Editar')}</Button>
      <Button variant="primary" disabled={busy||!pack.skills.some(s=>active.skillIDs.includes(s.id)&&s.counts.exercises>0)} onClick={()=>navigate({name:'study',id:pack.id,mode:'practice',skill:'@plan:'+active.id})}>{l('按计划练习','Practice plan','Practicar')}</Button>
    </>}
    {active && pack.skills.filter(s=>s.id.startsWith('gap-')&&active.skillIDs.includes(s.id)&&s.status==='empty').map(s=><div key={s.id} className="flex w-full items-center justify-between gap-2 t-callout">
      {s.title}<Button disabled={busy} onClick={async()=>{
        setBusy(true)
        try{
          const result=await api.invoke('generation.extend',{packId:pack.id,skillId:s.id,instruction:'Complete the missing chapter of this skill, including worked examples, practice and review cards.'})
          navigate({name:'run',id:result.runId})
        }catch(e){toast.warning((e as Error).message)}finally{setBusy(false)}
      }}>{l('重试补建','Retry lesson','Reintentar')}</Button>
    </div>)}
    {active?.gaps?.map(g=><div className="flex w-full flex-wrap items-center gap-2 rounded-lg bg-fill1 p-3 t-callout" key={g}>
      <span className="min-w-0 flex-1 break-words">{g}</span>
      <Button disabled={busy} onClick={()=>void fill(g)}>{l('AI 补建章节','Generate lesson','Crear tema')}</Button>
    </div>)}
    {active?.deadline && schedule && <details className="w-full rounded-xl border border-line p-3 t-callout" open>
      <summary className="cursor-pointer">{l('每日安排','Daily schedule','Horario')} · {l('计划截止','Plan deadline','Fecha límite')} {active.deadline} · {active.daily} {l('分钟/天','min/day','min/día')}</summary>
      <p className="mt-2 t-footnote text-text2">
        {schedule.total>0?l('预计还需 '+schedule.total+' 分钟','Estimated '+schedule.total+' min left','Quedan '+schedule.total+' min'):active.gaps?.length?l('有章节待补建','Topics pending','Temas pendientes'):l('计划内学习和练习已完成','Plan complete','Plan terminado')}
        {schedule.spent>0&&l(' · 本课今天已学 '+schedule.spent+' 分钟',' · '+schedule.spent+' min today in this course',' · '+schedule.spent+' min hoy en este curso')}
      </p>
      {schedule.left>0&&<p className="mt-2 text-danger">{l('考前还差 ','Short by ','Faltan ')}{schedule.left} min</p>}
      <div className="max-h-60 overflow-y-auto">{schedule.days.map(d=><div className="mt-2 border-t border-line pt-2" key={d.day}>
        <strong>{d.day===localDay()?l('今天','Today','Hoy'):d.day}</strong>
        {d.items.map(item=><button key={item.id+item.mode} type="button" className="flex w-full min-h-11 items-center justify-between gap-3 text-left hover:text-accent" onClick={()=>navigate({name:'study',id:pack.id,mode:item.mode,skill:item.id})}><span>{item.mode==='learn'?l('学习','Learn','Estudiar'):l('练习','Practice','Practicar')} · {item.title}</span><span className="shrink-0 text-text2">{item.minutes} min</span></button>)}
      </div>)}</div>
    </details>}
    <Dialog open={!!dialog} onClose={()=>{if(!busy)close()}} title={remove?l('删除计划？','Delete plan?','¿Eliminar plan?'):dialog==='edit'?l('编辑计划','Edit plan','Editar plan'):l('新建计划','New plan','Nuevo plan')} footer={<>
      {dialog==='edit'&&<Button variant="ghost" disabled={busy||thinking} onClick={()=>setDialog('remove')}>{l('删除计划','Delete plan','Eliminar plan')}</Button>}
      <Button disabled={busy} onClick={close}>{l('取消','Cancel','Cancelar')}</Button>
      <Button variant="primary" disabled={busy||thinking||(!remove&&invalid)} onClick={()=>void apply(remove?'remove':'save',dialog==='new'?undefined:active?.id)}>{remove?l('确认删除','Delete','Eliminar'):l('保存并切换','Save and switch','Guardar y usar')}</Button>
    </>}>
      {remove?<p>{active?.title} · {l('章节、错题和复习记录都会保留。','Lessons and progress will be kept.','Se conservan los temas y el progreso.')}</p>:<>
        <fieldset className="grid min-w-0 gap-3" disabled={thinking||busy}>
        <div className="flex flex-wrap gap-3 t-callout">
          <label className="grid flex-1 gap-1">{l('考试日期（可选）','Exam (optional)','Examen (opcional)')}<input className="min-w-0 rounded-lg border border-line bg-transparent p-2" type="date" value={deadline} onChange={e=>setDeadline(e.target.value)}/></label>
          <label className="grid flex-1 gap-1">{l('每天可用分钟','Minutes per day','Minutos por día')}<input className="w-full rounded-lg border border-line bg-transparent p-2" type="number" min={1} max={1440} value={daily} disabled={!deadline} onChange={e=>setDaily(e.target.value)}/></label>
        </div>
        {deadline&&deadline<=localDay()&&<p role="alert">{l('请选择今天之后的考试日期','Choose a future exam date','Elige una fecha futura')}</p>}
        <TextArea rows={2} maxLength={1200} label={l('本次目标与范围','Goal and scope','Objetivo y alcance')} value={goal} onChange={e=>{setGoal(e.target.value);setAdvice(undefined)}} placeholder={l('只复习数列和级数，先安排易错的知识点','Review sequences and series, weak topics first','Repasar sucesiones y series')}/>
        <div className="flex flex-wrap items-center gap-2">
          <Button disabled={thinking||busy||!goal.trim()} loading={thinking} onClick={()=>void suggest()}>{l('AI 拟定计划','Suggest with AI','Proponer con IA')}</Button>
          <span className="t-footnote text-text2">{l('根据课程大纲和掌握情况推荐','Based on topics and progress','Según temas y progreso')}</span>
        </div>
        {advice&&<div role="status" className="grid gap-1 rounded-lg bg-fill1 p-3 t-callout break-words">
          <p>{advice.reason}</p>
          {!!advice.gaps.length&&<p className="font-medium">{l('未匹配的内容','Unmatched topics','Sin coincidencia')} · {advice.gaps.join(' / ')}</p>}
        </div>}
        {gaps.map(g=><label key={g} className="flex items-center gap-2 t-callout"><input type="checkbox" checked onChange={()=>setGaps(gaps.filter(x=>x!==g))}/>{l('待补建','Missing','Pendiente')} · {g}</label>)}
        {deadline&&(+daily<1||+daily>1440||!Number.isInteger(+daily))&&<p role="alert">{l('每天可用时间为 1 至 1440 分钟','Use 1–1440 minutes','Usa 1–1440 minutos')}</p>}
        <TextField label={l('计划名称','Plan name','Nombre')} maxLength={80} value={title} onChange={e=>setTitle(e.target.value)} placeholder={l('例如，期中复习','Midterm review','Repaso parcial')}/>
        <div className="mt-4 flex items-center justify-between gap-2 t-callout">
          <span>{l('按勾选顺序学习','In selection order','En orden de selección')} · {ids.length}/{pack.skills.length}</span>
          <button type="button" className="py-2 text-accent" onClick={()=>setIds(ids.length===pack.skills.length?[]:pack.skills.map(s=>s.id))}>{ids.length===pack.skills.length?l('清空','Clear','Vaciar'):l('全选','Select all','Todos')}</button>
        </div>
        {pack.skills.map(s=><label key={s.id} className="flex min-h-11 cursor-pointer items-center gap-3 border-b border-line py-2 t-callout">
          <input type="checkbox" checked={ids.includes(s.id)} onChange={e=>setIds(e.target.checked?[...ids,s.id]:ids.filter(id=>id!==s.id))}/>
          <span className="flex-1 min-w-0 break-words">{s.title}</span>
          {ids.includes(s.id)&&<span className="text-accent">{ids.indexOf(s.id)+1}</span>}
        </label>)}
        </fieldset>
      </>}
    </Dialog>
  </div>
}
