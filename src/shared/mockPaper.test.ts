import { it, expect } from 'vitest'
import { matchPaper, validPaper, type Paper } from './mockPaper'
const refs = [{id:'a',skillID:'gas',level:1},{id:'b',skillID:'gas',level:2}]
const base = {title:'I',level:0,kind:'any',count:1,points:5,skills:['gas']}
const paper:Paper={minutes:45,parts:[base,{...base,title:'II',level:2,kind:'choice'}]}
const kind=(r:typeof refs[number])=>r.id==='a'?'numeric':'choice'
it('reserves the only compatible item for a constrained section',()=>{
  expect(matchPaper(paper,[...refs].reverse(),kind).map(g=>g[0].id)).toEqual(['a','b'])
})
it('does not silently relax type, scope, question or count',()=>{
  for(const patch of [{skills:['other']},{count:2},{ids:['b']},{kind:'choice'}]){
    expect(()=>matchPaper({...paper,parts:[{...base,...patch},paper.parts[1]]},refs,kind)).toThrow()
  }
})
it('rejects malformed templates',()=>{
  expect(validPaper({...paper,minutes:-1})).toBe(false)
  expect(validPaper({...paper,parts:[{...base,count:1.5}]})).toBe(false)
})
