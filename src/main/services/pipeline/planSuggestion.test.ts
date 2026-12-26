import {test,expect} from 'vitest'
import {parseSuggestion} from './planSuggestion'
const read=(order:unknown,gaps:string[]=[])=>parseSuggestion(JSON.stringify({order,title:'Exam',reason:'Review',gaps}),['a','b'])
test('preserves suggested order and reports absent topics',()=>{
  expect(read([2,1]).skills).toEqual(['b','a'])
  expect(read([],['missing'])).toMatchObject({skills:[],gaps:['missing']})
})
test('rejects malformed, duplicate and unknown selections',()=>{
  for(const order of [[0],[3],[1,1],[1.2],['1'],[],null]) expect(()=>read(order)).toThrow()
  expect(()=>parseSuggestion('bad',[])).toThrow()
})
