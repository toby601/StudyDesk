import { expect,test } from 'vitest'
import { calendar,validDay } from './planCalendar'
import { makeSkillRef,makePack,encodePack,decodePack } from './schema/pack'
const a=makeSkillRef({id:'a',title:'A',minutes:120})
a.counts.exercises=3
const plan={id:'x',title:'X',skillIDs:['a'],startDay:'2028-02-28',deadline:'2028-03-03',daily:45,gaps:['B']}
test('calendar persists, respects leap day and excludes the exam',()=>{
 const pack=makePack({id:'test',title:'Test',skills:[a],studyPlans:[plan]})
 expect(decodePack(encodePack(pack)).studyPlans).toEqual([plan])
 const {days,left}=calendar(plan,[a])
 expect(days.map(d=>d.day)).toEqual(['2028-02-28','2028-02-29','2028-03-01','2028-03-02'])
 expect(days.map(d=>d.items.reduce((n,i)=>n+i.minutes,0))).toEqual([30,30,30,30])
 expect(days.at(-1)?.items[0].mode).toBe('practice')
 expect(left).toBe(0)
})
test('capacity, order and invalid dates',()=>{
 expect(validDay('2027-02-29')).toBe(false)
 const b=makeSkillRef({id:'b',title:'B',minutes:15})
 const {days,left}=calendar({...plan,daily:20,skillIDs:['b','a']},[a,b])
 expect(days[0].items.map(i=>i.id)).toEqual(['b','a'])
 expect(left).toBe(55)
})

import {emptyProgress,makeSkillProgress,makeAttempt} from './schema/progress'
test('missed days roll forward, subtract time already spent and report overflow',()=>{
 const progress=emptyProgress()
 progress.days.push({day:'2028-03-01',minutes:30,attempts:0,correct:0})
 const result=calendar(plan,[a],progress,'2028-03-01')
 expect(result.days.map(d=>d.items.reduce((n,i)=>n+i.minutes,0))).toEqual([15,45])
 expect(result.left).toBe(60)
 progress.days[0].minutes=55
 expect(calendar(plan,[a],progress,'2028-03-01').days[0].day).toBe('2028-03-02')
 expect(calendar(plan,[a],progress,'2028-03-03').left).toBe(120)
})
test('finished lessons, mistakes and repeated answers adapt without changing records',()=>{
 const p=emptyProgress()
 p.skills.a=makeSkillProgress({lessonDone:true})
 const read=()=>calendar(plan,[a],p,plan.startDay)
 expect(read().total).toBe(40)
 p.attempts.push(makeAttempt({exerciseID:'1',skill:'a',credit:0}))
 expect(read().total).toBe(45)
 for(const exerciseID of ['1','1','2','3']) p.attempts.push(makeAttempt({exerciseID,skill:'a',credit:1,hints:exerciseID==='3'?1:0}))
 expect(read().total).toBe(14)
 p.attempts.push(makeAttempt({exerciseID:'3',skill:'a',credit:1}))
 const before=JSON.stringify(p)
 expect(read().days).toEqual([])
 expect(JSON.stringify(p)).toBe(before)
})

test('short transition moves to the next session without losing time',()=>{
 const p=emptyProgress()
 p.skills.a=makeSkillProgress({lessonDone:true})
 p.days.push({day:plan.startDay,minutes:37,attempts:1,correct:0})
 p.attempts.push(makeAttempt({skill:'a',exerciseID:'one',credit:0}))
 const b=makeSkillRef({id:'b',title:'B',minutes:20})
 const result=calendar({...plan,skillIDs:['a','b']},[a,b],p,plan.startDay)
 expect(result.days.map(day=>day.items.map(t=>t.minutes))).toEqual([[8],[19],[18],[20]])
 expect(result.total).toBe(65)
})
