import { weakOptions } from './questionQuality'
import { decodeExercise, type Exercise } from './schema/exercises'
import type { Paper } from './mockPaper'
export const supported = ['choice','numeric','truefalse','short','open']
export type Question = { rubric?: {text:string;points:number}[]; review?: { fixes:string[] }; prompt:string; skill:string; kind:string; level:number; solution:string; options?:string[]; answer:number|string|boolean }
const clean=(s:unknown,max=3000):s is string=>typeof s==='string' && !!s.trim() && s.length<=max && !/!\[|<img/i.test(s)
const norm=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
export function verifyQuestions(p:Paper, topics:string[], reference='') {
  const seen=new Set<string>()
  if(p.parts.reduce((n,x)=>n+x.count,0)>20) throw Error('AI 仿真卷每次最多 20 题，请减少题量。')
  const doc=norm(reference)
  for(const part of p.parts) {
    if(!Array.isArray(part.generated)||part.generated.length!==part.count) throw Error('AI 题量与分区不符，请重新生成。')
    for(const q of part.generated){
      if(!q || !clean(q.prompt) || !clean(q.solution,6000) || !topics.includes(q.skill) || (part.skills.length && !part.skills.includes(q.skill)) ||
        !supported.includes(q.kind) || (part.kind!=='any' && q.kind!==part.kind) || ![1,2,3].includes(q.level) || (part.level && q.level!==part.level)) throw Error('题型、难度、范围或解析不符合要求，请重新生成。')
      const key=norm(q.prompt)
      if(!key || seen.has(key) || doc.includes(key)) throw Error('发现重复题干，请重新生成。')
      seen.add(key)
      const a=q.answer, opts=q.options
      if(q.kind==='numeric'? typeof a!=='number'||!Number.isFinite(a)
        :q.kind==='truefalse'? typeof a!=='boolean'
        :q.kind==='open'? !clean(a,2000)||!Array.isArray(q.rubric)||q.rubric.length<2||q.rubric.length>8||q.rubric.some(c=>!c||!clean(c.text,400)||!Number.isInteger(c.points)||c.points<1||c.points>1000)
        :q.kind==='short'? !clean(a,200)
        : !Array.isArray(opts)||opts.length<2||opts.length>8||!opts.every(o=>clean(o,800))||weakOptions(opts)||typeof a!=='number'||!Number.isInteger(a)||a<0||a>=opts.length) throw Error('题目答案或选项无效，请重新生成。')
    }
  }
}
export function materialize(q:Question,id:string,points:number):Exercise {
  const answer=q.kind==='choice'?{kind:q.kind,multi:false,shuffle:false,options:q.options!.map((md,i)=>({id:'o'+i,md,correct:i===q.answer}))}
    :q.kind==='numeric'?{kind:q.kind,value:String(q.answer),relTol:0.005,absTol:0}
    :q.kind==='open'?{kind:q.kind,modelAnswer:q.answer,rubric:q.rubric}
    :q.kind==='short'?{kind:q.kind,accepted:[q.answer],exact:true,typoTolerance:false}
    :{kind:q.kind,value:q.answer}
  return decodeExercise({id,skill:q.skill,points,level:q.level,answer,prompt:[{type:'text',md:q.prompt}],solution:[{type:'text',md:q.solution}],tags:['AI']})!
}
