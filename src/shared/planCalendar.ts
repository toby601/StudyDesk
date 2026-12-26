import type { Pack,PackUnit } from './schema/pack'
export function localDay(now=new Date()){
  return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-')
}
export function validDay(day:string){
  return /^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day))&&new Date(day).toISOString().slice(0,10)===day
}
type Progress = import('./schema/progress').StudyProgress
type Topic = Pack['skills'][number]

function workload(s:Topic,progress?:Progress){
  const duration=Math.max(1,s.minutes)
  const base=s.counts.exercises+s.counts.templates>0 ? Math.max(1,Math.floor(duration/3)):0
  const learned=progress?.skills[s.id]?.lessonDone===true
  const learn=learned?0:duration-base
  if(!progress||!base) return {s,learn,practice:base}
  // Count only the most recent answer for each distinct question.
  const latest=new Map<string,Progress['attempts'][number]>()
  for(const a of progress.attempts){
    if(a.skill!==s.id) continue
    const prior=latest.get(a.exerciseID)
    if(!prior||Date.parse(a.date)>=Date.parse(prior.date)) latest.set(a.exerciseID,a)
  }
  const recent=[...latest.values()].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)).slice(0,5)
  const unresolved=progress.mistakes.filter(m=>m.skill===s.id&&!m.resolved).length
  const target=Math.min(5,s.counts.exercises+s.counts.templates)
  const independent=recent.filter(a=>a.credit>=1&&!a.hints).length
  const misses=recent.filter(a=>a.credit<1).length
  const rest=Math.ceil(base*Math.max(0,1-independent/target))
  const extra=Math.min(base,Math.max(misses,unresolved)*5)
  return {s,learn,practice:rest+extra}
}

export function calendar(plan:PackUnit,skills:Pack['skills'],progress?:Progress,today=localDay()){
  const days:{day:string;items:{id:string;title:string;minutes:number;mode:'learn'|'practice'}[]}[]=[]
  const {daily,startDay,deadline}=plan
  let left=0
  if(!daily||daily<1||daily>1440||!startDay||!deadline||!validDay(startDay)||!validDay(deadline))return {days,left,total:0,spent:0}
  const start=Date.parse(progress && today>startDay?today:startDay), end=Date.parse(deadline)
  const spent=progress && today>=startDay ? Math.max(0,Math.ceil(progress.days.find(d=>d.day===today)?.minutes??0)):0
  const picked=plan.skillIDs.flatMap(id=>skills.filter(s=>s.id===id)).map(s=>workload(s,progress))
  const total=picked.reduce((n,s)=>n+s.learn+s.practice,0)
  const count=Math.max(0,(end-start)/86400000)
  const first=Math.max(0,daily-spent)
  const budget=Math.min(daily,Math.max(1,Math.ceil(total/Math.max(1,count)),Math.ceil((total-first)/Math.max(1,count-1))))
  let remaining=0
  let dayIndex=first?0:1
  for(const {s,learn,practice} of picked){
    let minutes=learn+practice
    while(minutes>0){
      if(!remaining){
        const time=start+dayIndex*86400000
        if(time>=end){left+=minutes;break}
        days.push({day:new Date(time).toISOString().slice(0,10),items:[]})
        remaining=dayIndex===0?Math.min(budget,first):budget
        dayIndex++
      }
      const mode=minutes<=practice?'practice':'learn'
      const part=Math.min(remaining,mode==='learn'?minutes-practice:minutes)
      days[days.length-1].items.push({mode,id:s.id,title:s.title,minutes:part})
      remaining-=part
      minutes-=part
    }
  }
  // Avoid switching topics for a tiny fragment when tomorrow can absorb it.
  for(let i=0;i+1<days.length;i++){
    const items=days[i].items
    const tail=items[items.length-1]
    const next=days[i+1].items
    if(items.length>1 && tail.minutes<5 && tail.id===next[0].id && tail.mode===next[0].mode &&
      next.reduce((sum,item)=>sum+item.minutes,tail.minutes)<=daily){
      next[0].minutes+=tail.minutes
      items.pop()
    }
  }
  return {days,left,total,spent}
}
