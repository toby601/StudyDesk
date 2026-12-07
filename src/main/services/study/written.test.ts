import {expect,it} from 'vitest'
import {markSteps} from './written'
import {materialize,verifyQuestions,type Question} from '@shared/simulation'
import {encodeExercise,decodeExercise} from '@shared/schema'
const q:Question={skill:'gas',prompt:'Derive P.',kind:'open',solution:'Given n,V,T, use PV=nRT.',level:2,answer:'nRT/V',rubric:[{text:'law',points:2},{text:'solve',points:2},{text:'unit',points:1}]}
const ex=decodeExercise(encodeExercise(materialize(q,'e',10)))!
const marks=[1,0.5,0].map((credit,index)=>({index,credit,comment:'evidence'}))
const drill={prompt:'Try again',solution:'Solution'}
it('uses a fixed weighted rubric after serialization, even after points change',()=>{
  const result=markSteps(ex,{marks,drill})
  expect(result.credit).toBe(0.6)
  expect(result.written?.steps.map(x=>x.earned)).toEqual([4,2,0])
  expect(result.status).toBe('partial')
  expect(result.written?.drill).toEqual(drill)
})
it('requires complete, unique, in-range scoring and targeted feedback',()=>{
  for(const bad of [marks.slice(1),[marks[0],marks[0],marks[1]],[...marks.slice(0,2),{...marks[2],credit:2}]])expect(()=>markSteps(ex,{marks:bad,drill})).toThrow()
  expect(()=>markSteps(ex,{marks})).toThrow()
  expect(markSteps(ex,{marks:marks.map(x=>({...x,credit:1}))}).credit).toBe(1)
})
it('does not accept an open question without a rubric',()=>{
  const p={minutes:20,parts:[{title:'I',kind:'open',level:2,count:1,points:10,skills:['gas'],generated:[q]}]}
  verifyQuestions(p,['gas'])
  expect(()=>verifyQuestions({...p,parts:[{...p.parts[0],generated:[{...q,rubric:[]}]}]},['gas'])).toThrow()
})