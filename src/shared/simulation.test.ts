import {it,expect} from 'vitest'
import {verifyQuestions, type Question} from './simulation'
import {makePack,makeSkill,emptyProgress,encodeExamRun,decodeExamRun} from './schema'
import {ExamBuilder} from '@engine/study/exam'
import type {Paper} from './mockPaper'
const q:Question={prompt:'Find pressure in Pa.',skill:'gas',kind:'numeric',level:2,answer:125,solution:'PV=nRT'}
const make=(questions:Question[]):Paper=>({simulation:true,minutes:40,parts:[{title:'Gas',skills:['gas'],kind:'any',level:2,count:questions.length,points:7,generated:questions}]})
it('rejects copied and repeated prompts',()=>{
  expect(()=>verifyQuestions(make([q]),['gas'],'1. FIND pressure in Pa!')).toThrow()
  expect(()=>verifyQuestions(make([q,q]),['gas'])).toThrow()
})
it('rejects missing questions, invalid keys and scope changes',()=>{
  for(const patch of [{skill:'other'},{level:1},{answer:Infinity},{kind:'choice',options:['A','B'],answer:2},{kind:'choice',options:['A','A'],answer:0},{kind:'truefalse',answer:'false'}])
    expect(()=>verifyQuestions(make([{...q,...patch}]),['gas'])).toThrow()
  const p=make([q]);p.parts[0].count=2
  expect(()=>verifyQuestions(p,['gas'])).toThrow()
})
it('preserves generated questions independently of the bank across progress serialization',()=>{
  const paper=make([q,{...q,prompt:'Choose',kind:'choice',options:['a','b'],answer:1},{...q,prompt:'Is it true?',kind:'truefalse',answer:false},{...q,prompt:'Symbol?',kind:'short',answer:'R'}])
  const plan=ExamBuilder.build(makePack({id:'p',title:'Test'}),[makeSkill({id:'gas',title:'Gas'})],emptyProgress(),{paper})!
  const run=decodeExamRun(JSON.parse(JSON.stringify(encodeExamRun(plan.run))))!
  expect(plan.totalPoints).toBe(28)
  expect(run.items.map(x=>ExamBuilder.exercise(x,[])?.answer.kind)).toEqual(['numeric','choice','truefalse','short'])
  expect(run.items[0].generated?.answer).toMatchObject({value:'125'})
  expect(run.items[2].generated?.answer).toMatchObject({value:false})
  expect(run.items[3].generated?.answer).toMatchObject({accepted:['R']})
})
it('guards against labeled duplicates and catch-alls without conflating signed values',()=>{
  const check=(options:string[])=>verifyQuestions(make([{...q,kind:'choice',answer:0,options}]),['gas'])
  expect(()=>check(['A. 压强增大','B. 压强增大'])).toThrow()
  expect(()=>check(['1','2','以上都正确'])).toThrow()
  expect(()=>check(['-2','2','0'])).not.toThrow()
})
