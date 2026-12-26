import { useState, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, toast } from '@renderer/design'
import { api } from '@renderer/lib/api'
import { ExamBuilder } from '@engine/study'
import { paperKindMatches, paperKinds, validPaper, type Paper, type PaperPart } from '@shared/mockPaper'
import type { CourseData } from '../data'

const key = (id:string) => 'studydesk.exam.v1:' + id
const part = (n:number): PaperPart => ({ title:'Part '+n, count:1, points:5, level:0, kind:'any', skills:[] })
export function initialPaper(data:CourseData): Paper {
  try {
    const p = JSON.parse(localStorage.getItem(key(data.pack.id)) || 'null')
    if (validPaper(p)) return p
  } catch { /* first use */ }
  return { minutes:60, parts:[part(1)] }
}
const input = 'mt-1 block min-w-0 w-full rounded-lg border border-line bg-surface px-2 py-1.5 t-callout text-text'
const toggleId=(ids:string[],id:string)=>ids.includes(id)?ids.filter(x=>x!==id):[...ids,id]
export function PaperEditor({ loading,setLoading,data,custom,toggle,paper,change }: {
 loading:boolean;setLoading:(v:boolean)=>void;data:CourseData;custom:boolean;toggle:(v:boolean)=>void;paper:Paper;change:(p:Paper)=>void
}) {
  const { i18n } = useTranslation()
  const zh=i18n.language.startsWith('zh'), es=i18n.language.startsWith('es')
  const l=(z:string,e:string,s:string)=>zh?z:es?s:e
  const labels=l('不限题型 选择 计算 表达式 方程 简答 判断 填空 多小题 配对 排序 集合 区间 坐标 标注 化学 主观题','Any Choice Numeric Expression Equation Short True/false Cloze Multipart Matching Ordering Set Interval Point Label Chemistry Open','Todas Opción Cálculo Expresión Ecuación Respuesta V/F Huecos Multipartes Parejas Orden Conjunto Intervalo Punto Etiqueta Química Abierta').split(' ')
  const levels=l('不限难度 基础 标准 挑战','Any Basic Standard Advanced','Todos Básico Estándar Difícil').split(' ')

  const [range,setRange]=useState('')
  const importedRange=useRef('')
  const [source,setSource]=useState('')
  const [notes,setNotes]=useState(paper.reviewNotes??'')
  const [lastNotes,setLastNotes]=useState(paper.reviewNotes??'')
  const [error,setError]=useState('')
  const [generating,setGenerating]=useState(false)
  const historyKey = key(data.pack.id)+':recent-prompts'
  function priorPrompts() {
    const current = paper.parts.flatMap(x=>x.generated?.map(q=>q.prompt)??[])
    let older: string[] = []
    try {
      const stored=JSON.parse(localStorage.getItem(historyKey)??'[]')
      if(Array.isArray(stored)) older=stored.filter(v=>typeof v==='string')
    } catch { /* no local history */ }
    return [...new Set([...current,...older])].slice(0,40).map(s=>s.slice(0,600))
  }
  const reference=useRef('')
  const ready=paper.parts.every(x=>x.generated?.length===x.count)
  const all=paper.parts.flatMap(x=>x.generated??[])
  const reviewed=all.length>0 && all.every(q=>Array.isArray(q.review?.fixes))
  const replaced=all.filter(q=>q.review?.fixes?.length)
  const writtenOnly=paper.parts.every(x=>x.kind==='open')
  const strip=(p:Paper)=>({...p,parts:p.parts.map(({generated,...rest})=>rest)})
  const generate=async(recheck=false)=>{
    setLoading(true);setGenerating(true);setError('')
    try{
      const result=await api.invoke('study.analyzePaper',{path:reference.current,range:importedRange.current,topics:data.skills.map(({id,title})=>({id,title})),plan:recheck?paper:strip(paper),recheck,instructions:notes,previous:recheck?priorPrompts().filter(p=>!all.some(q=>q.prompt.slice(0,600)===p)):priorPrompts()})
      try {
        const prompts=result.parts.flatMap(x=>x.generated?.map(q=>q.prompt.slice(0,600))??[])
        localStorage.setItem(historyKey,JSON.stringify([...new Set([...prompts,...priorPrompts()])].slice(0,40)))
      } catch { /* saving the paper itself takes priority */ }
      setLastNotes(notes);update({...result,simulation:true,reviewNotes:notes})
    }catch(e){if(!ready)update({...strip(paper),simulation:true});setError((ready?l('本次未通过，仍显示原卷。','Review failed. Previous paper retained. ','Falló la revisión. Se conserva el anterior. '):'')+(e as Error).message)}finally{setLoading(false);setGenerating(false)}
  }
  const picker=useRef<HTMLInputElement>(null)
  const update=(p:Paper)=>{
    if(p.simulation && !p.parts.every(x=>x.generated?.length===x.count)) p=strip(p)
    change(p)
    if(validPaper(p)) try {localStorage.setItem(key(data.pack.id),JSON.stringify(p))} catch {toast.error(l('方案保存失败','Could not save','Error al guardar'))}
  }
  const patch=(n:number,x:Partial<PaperPart>)=>update({...paper,parts:paper.parts.map((p,i)=>i===n?{...p,...x,...((x.kind!==undefined||x.level!==undefined||x.skills!==undefined||x.ids!==undefined||x.count!==undefined&&!x.generated)?{generated:undefined}:{})}:p)})
  const analyze=async(file:File)=>{
    setLoading(true);setError('')
    try {
      const result=await api.invoke('study.analyzePaper',{path:api.pathForFile(file),range:range.trim(),topics:data.skills.map(({id,title})=>({id,title}))})
      reference.current=api.pathForFile(file);importedRange.current=range.trim();update(result);setSource(file.name+(range.trim()?' · #'+range.trim():''))
    }catch(e){toast.error((e as Error).message)}finally{setLoading(false)}
  }
  const skills=Object.fromEntries(data.skills.map(s=>[s.id,s]))
  const refs=custom?ExamBuilder.pool(skills,true,true).refs:[]
  return <fieldset disabled={loading} className="mt-4 min-w-0" data-paper-editor>
    <div className="flex gap-1 rounded-xl bg-sunken p-1">{[false,true].map((v,i)=><button key={i} aria-pressed={custom===v} className={'flex-1 rounded-lg p-2 t-ui '+(custom===v?'bg-surface shadow-sm font-medium':'text-text2')} onClick={()=>toggle(v)}>{v?l('自定义组卷','Custom paper','Personalizar'):l('课程默认','Course default','Predeterminado')}</button>)}</div>
    {custom && <div className="mt-4 grid gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="t-footnote text-text2">{l('考试时长（分钟）','Minutes','Minutos')}<input data-minutes className={input} type="number" min={1} max={600} value={paper.minutes||''} onChange={e=>update({...paper,minutes:+e.target.value})}/></label>
        {!api.remote && <label className="t-footnote text-text2">{l('导入题号（留空为整卷）','Question range (blank for all)','Preguntas (vacío para todas)')}<input data-range className={input} placeholder="10-12" maxLength={16} value={range} onChange={e=>setRange(e.target.value)}/></label>}
        {!api.remote && <Button variant="ghost" loading={loading} onClick={()=>picker.current?.click()}>{l('导入往年卷 / 参考卷','Import reference paper','Importar examen')}</Button>}
        <input type="file" hidden ref={picker} accept=".pdf,.docx,.txt,.md" onChange={e=>{const f=e.target.files?.[0];if(f)void analyze(f);e.target.value=''}}/>
      </div>
      <p className="t-footnote text-text2">{source && <strong>{source} · </strong>}{l('选择文件后，将提取的文字和知识点名称交给当前 AI 估算题型与难度。按题号导入时默认每题 5 分钟，可修改。','The current AI receives text and topic names to estimate types and difficulty. Selected questions default to 5 minutes each. You can edit the time.','La IA recibe texto y temas para estimar tipos y dificultad. El intervalo usa 5 minutos por pregunta. Puedes editar el tiempo.')}</p>
      {!api.remote && <div className="rounded-xl bg-sunken p-3 grid gap-2" data-simulation>
        <div className="flex items-center justify-between gap-2"><strong>{ready?l('AI 仿真卷已生成','AI paper ready','Examen generado'):l('AI 仿真出卷','AI parallel exam','Simulacro con IA')}</strong>
        {paper.simulation && <button className="t-footnote text-accent" onClick={()=>update({...strip(paper),simulation:false})}>{l('改用题库','Use bank','Usar banco')}</button>}</div>
        <p className="t-footnote text-text2">{l('导入参考卷后，先调整下方分区，再生成新题。支持单选、计算、判断、简短填答和主观题，最多 20 题。生成后将独立作答、审题，最多重出两轮。参考卷文字、要求、题目和解析会多次发送给当前 AI，消耗更多额度。','Import a reference and edit sections first. Up to 20 single-choice, numeric, true/false, short or written items. Review sends the reference, preferences, items and solutions to your AI in multiple calls, with up to two retries.','Importa y edita las secciones. Hasta 20 preguntas de opción única, cálculo, V/F, respuesta corta o desarrollo. Se enviarán el texto, preferencias, preguntas y soluciones a tu IA en varias llamadas, con dos reintentos como máximo.')}</p>
        {!source && !writtenOnly && <Button variant="secondary" disabled={loading} onClick={()=>{setRange('');importedRange.current='';update({minutes:20,parts:[{...part(1),kind:'open',title:l('计算与推导','Written work','Desarrollo'),level:2,points:10}]})}}>{l('主观题专练（无需参考卷）','Written practice without a reference','Desarrollo sin examen de referencia')}</Button>}
        {paper.parts.some(x=>x.kind==='open') && <p className="t-footnote text-text2">{l('支持公式和手写图片。交卷后，当前 AI 会按预设评分点批改作答并给出针对性练习。','Use formulas or photos. Your AI grades submitted work against a fixed rubric and provides practice.','Usa fórmulas o fotos. Tu IA corregirá con una rúbrica y propondrá práctica.')}</p>}
        <textarea data-ai-notes className={input} maxLength={800} rows={2} placeholder={l('选填，例如：侧重单位换算，避免重复情境','Optional focus or constraints','Preferencias opcionales')} value={notes} onChange={e=>setNotes(e.target.value)}/>
        <Button data-generate variant="secondary" disabled={(!source&&!writtenOnly)||range.trim()!==importedRange.current||!validPaper(paper)||loading} onClick={()=>void generate()}>{generating?l('正在出卷与独立复核…','Generating and reviewing…','Generando y revisando…'):ready?l('重新生成新题','Regenerate','Regenerar'):l('生成 AI 仿真卷','Generate AI exam','Generar examen')}</Button>
        {ready && (source||writtenOnly) && range.trim()===importedRange.current && <Button variant="ghost" disabled={loading} onClick={()=>void generate(true)}>{l('复核当前卷，仅重出不合格题','Review and replace failed items','Revisar y sustituir fallos')}</Button>}
        {source && range.trim()!==importedRange.current && <p role="status">{l('请重新导入以应用新题号。','Reimport to apply the new range.','Importa de nuevo para cambiar el intervalo.')}</p>}
        {ready && reviewed && <details data-audit className="rounded-lg bg-surface p-3 t-footnote">
          <summary className="cursor-pointer font-medium">{l('独立复核通过','Review passed','Revisión superada')} · {all.length} {l('题','items','preguntas')} · {l('重出','Replaced','Sustituidas')} {replaced.length}</summary>
          <p className="my-2 text-text2">{l('已独立作答并检查题型、难度、答案、解析和生成时的要求。AI 复核仍可能出错。','Blind solve and review of type, difficulty, key, explanation and original constraints. AI can err.','Se revisaron tipo, dificultad, respuesta, explicación y requisitos originales. La IA puede fallar.')}</p>
          {all.map((q,i)=>q.review!.fixes.length>0 && <p key={i}>{l('题号','Q','P')} {i+1} · {q.review!.fixes.join(' / ')}</p>)}
        </details>}
        {ready && notes!==lastNotes && <p role="status" className="t-footnote text-accent">{l('请复核当前卷或重新生成以应用新要求。','Regenerate to apply changed preferences.','Regenera para aplicar los cambios.')}</p>}
        {ready && <p className="t-footnote">{l('可直接调整分值、顺序和时长。计算题按指定单位填写数字，允许 0.5% 相对误差。AI 答案和难度估计可能有误。','New questions selected. Edit points, order and time directly. Check AI answers.','Puedes editar puntos, orden y tiempo. Revisa las respuestas de la IA.')}</p>}
        {paper.simulation && !ready && <p role="status">{l('结构已变化，请重新生成或改用题库。重启后需重新导入参考卷才能生成。','Regenerate or switch to the bank. Reimport the reference after restart.','Regenera o usa el banco. Vuelve a importar tras reiniciar.')}</p>}
        {error && <p role="alert" className="text-danger t-footnote">{error}</p>}
      </div>}
      {paper.parts.map((x,i)=>{
        const candidates=refs.filter(r=>{
          const s=skills[r.skillID]
          const e=r.isTemplate?s.templates.find(t=>t.id===r.id.split('#')[0]):s.exercises.find(t=>t.id===r.id)
          return (!x.skills.length||x.skills.includes(r.skillID))&&(!x.level||x.level===r.level)&&paperKindMatches(x.kind,e?.answer.kind??'')
        })
        const written=candidates.some(r=>(!x.ids?.length||x.ids.includes(r.id))&&skills[r.skillID].exercises.some(e=>e.id===r.id&&e.answer.kind==='open'))
        const count=candidates.filter(r=>!x.ids?.length||x.ids.includes(r.id)).length
        return <div key={i} data-paper-part className="rounded-2xl border border-line p-3">
          <div className="flex items-center gap-3"><input className={input+' flex-1 font-medium'} aria-label={l('分区名称','Section','Sección')} value={x.title} maxLength={100} onChange={e=>patch(i,{title:e.target.value})}/>
          {i>0 && <button className="t-footnote text-text2" onClick={()=>{const parts=[...paper.parts];parts.splice(i-1,0,...parts.splice(i,1));update({...paper,parts})}}>{l('上移','Up','Subir')}</button>}
          <button className="t-footnote text-danger disabled:opacity-30" disabled={paper.parts.length===1} onClick={()=>update({...paper,parts:paper.parts.filter((_,j)=>i!==j)})}>{l('移除','Remove','Eliminar')}</button></div>
          <div className="mt-2 grid grid-cols-2 gap-2 @lg:grid-cols-4 t-footnote text-text2">
            <label>{l('题型','Type','Tipo')}<select className={input} value={x.kind} onChange={e=>patch(i,{kind:e.target.value,ids:[]})}>{paperKinds.map((k,n)=><option key={k} value={k}>{labels[n]}</option>)}</select></label>
            <label>{l('难度','Difficulty','Dificultad')}<select className={input} value={x.level} onChange={e=>patch(i,{level:+e.target.value,ids:[]})}>{levels.map((k,n)=><option key={n} value={n}>{k}</option>)}</select></label>
            <label>{l('题量','Count','Cantidad')}<input className={input} type="number" min={1} max={100} value={x.count||''} onChange={e=>patch(i,{count:+e.target.value})}/></label>
            <label>{l('每题分值','Points each','Puntos')}<input className={input} type="number" min={1} max={1000} value={x.points||''} onChange={e=>patch(i,{points:+e.target.value})}/></label>
          </div>
          {x.generated && <details className="mt-3 t-footnote"><summary className="cursor-pointer">{l('预览新题','Preview','Vista previa')} · {x.generated.length}</summary>
            {x.generated.map((q,j)=><div key={j} className="mt-2 border-t border-line pt-2 whitespace-pre-wrap break-words"><p>{j+1}. {q.prompt}</p>{q.kind==='choice' && q.options?.map((o,k)=><p key={k}>{String.fromCharCode(65+k)}. {o}</p>)}
              {x.count>1 && <button className="mt-2 text-danger" onClick={()=>patch(i,{count:x.count-1,generated:x.generated!.filter((_,k)=>k!==j)})}>{l('移除此题','Remove question','Quitar pregunta')}</button>}</div>)}</details>}
          <details className="mt-3 t-footnote">
            <summary className="cursor-pointer rounded-lg bg-sunken px-3 py-2.5">
              <span className="inline-flex w-[90%] flex-wrap items-center justify-between gap-x-3 gap-y-1 align-middle">
                <span>{l('知识点范围','Topics','Temas')} · {x.skills.length ? l('已选 ','Selected ','Selección ')+x.skills.length+'/'+data.skills.length : l('全部知识点','All topics','Todos')}</span>
                {!paper.simulation && <span className={count<x.count?'text-danger':'text-text2'}>{count} {l('题可用','available','disponibles')}</span>}
              </span>
            </summary>
            <div className="my-2 grid max-h-60 gap-2 overflow-auto">
            <button type="button" className="justify-self-start rounded-lg border border-line px-3 py-2" onClick={()=>patch(i,{skills:[],ids:[]})}>{l('使用全部知识点','Use all topics','Usar todos')}</button>
            {data.skills.map(s=><label className="flex items-center gap-2 py-1" key={s.id}><input type="checkbox" checked={x.skills.includes(s.id)} onChange={()=>patch(i,{skills:toggleId(x.skills,s.id),ids:[]})}/> {s.title}</label>)}
            {!paper.simulation && <><p className="text-text3">{l('不勾选时从全部候选题中抽取。','Leave empty to draw from all candidates.','Sin selección se usan todas.')}</p>
            {candidates.map(r=><label key={r.id} className="truncate"><input type="checkbox" checked={!!x.ids?.includes(r.id)} onChange={()=>patch(i,{ids:toggleId(x.ids??[],r.id)})}/> {skills[r.skillID].exercises.find(e=>e.id===r.id)?.prompt.map(b=>'md' in b?b.md:'').join(' ')||r.id}</label>)}</>}</div>
          </details>
          {!paper.simulation && count<x.count && <p className="mt-2 t-footnote text-danger">{l('还差 '+(x.count-count)+' 题，请调整范围、难度或题量。','Not enough questions. Adjust topics, level or count.','Faltan preguntas. Ajusta los temas, nivel o cantidad.')}</p>}
          {!paper.simulation && written && <p className="mt-2 t-footnote text-text2">{l('含主观题，交卷时由当前 AI 批改。','Written responses go to your AI for grading.','Tu IA corregirá las respuestas abiertas.')}</p>}
        </div>
      })}
      <Button variant="ghost" disabled={paper.parts.length>=30} onClick={()=>update({...paper,parts:[...paper.parts,part(paper.parts.length+1)]})}>{l('＋ 添加分区','+ Section','+ Sección')}</Button>
    </div>}
  </fieldset>
}

