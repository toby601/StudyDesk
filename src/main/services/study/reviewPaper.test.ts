import { it, expect } from 'vitest'
import { reviewPaper } from './reviewPaper'
const context={topics:[{id:'gas',title:'Gas'}],language:'en',preferences:'integer',document:'reference',previous:[]}
const q=(n:number)=>({prompt:'Pressure in Pa for case '+n,answer:n,kind:'numeric',level:1,solution:'worked '+n,skill:'gas'})
const paper={minutes:20,parts:[{count:2,title:'A',kind:'numeric',skills:['gas'],points:3,level:1,generated:[q(1),q(2)]}]}
const ok={type:true,answer:true,difficulty:true,solution:true,requirements:true}
const json=(items:unknown[])=>JSON.stringify({items})
for(const key of [...Object.keys(ok),'blind']){
  it('rechecks only the failed slot: '+key,async()=>{
    let fixed=false
    const result=await reviewPaper(paper,context,async(system,data:any)=>{
      if(system.startsWith('Solve')){
        expect(data).toHaveLength(fixed?1:2)
        expect(JSON.stringify(data)).not.toMatch(/answer|solution|worked/)
        return json(data.map((v:any)=>({id:v.id,answer:v.id==='1-1'?1:fixed?3:key==='blind'?9:2,derivation:'work'})))
      }
      if(system.startsWith('Replace')){
        expect(data.items.map((v:any)=>v.id)).toEqual(['1-2'])
        fixed=true
        return json([{id:'1-2',question:q(3)}])
      }
      return json(data.items.map((v:any)=>({...ok,id:v.id,...(!fixed&&v.id==='1-2'?{[key]:false}:{})})).reverse())
    })
    expect(result.parts[0].generated![0]).toEqual({...q(1),review:{fixes:[]}})
    expect(result.parts[0].generated![1].answer).toBe(3)
    expect(result.parts[0].generated![1].review?.fixes).toHaveLength(1)
  })
}
it('rejects missing, duplicate and malformed review responses',async()=>{
  for(const reply of ['invalid',json([]),json([{id:'1-1'},{id:'1-1'}]),json([{id:'1-1'},{id:'1-2'}])]){
    await expect(reviewPaper(paper,context,async()=>reply)).rejects.toThrow()
  }
})
it('stops after two failed repairs and preserves the original',async()=>{
  let n=0
  const wrong={...paper,parts:[{...paper.parts[0],generated:[{...q(1),kind:'invalid'},{...q(2),kind:'invalid'}]}]}
  await expect(reviewPaper(wrong,context,async()=>{n++;return json([{id:'1-1',question:null},{id:'1-2',question:null}])})).rejects.toThrow('两轮')
  expect(n).toBe(2)
  expect(wrong.parts[0].generated[0].answer).toBe(1)
})
