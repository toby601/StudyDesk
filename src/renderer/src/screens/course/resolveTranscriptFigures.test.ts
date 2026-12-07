import { it, expect } from 'vitest'
import { resolveTranscriptFigures } from './resolveTranscriptFigures'
import type { TutorTranscript } from '@shared/ipc/courses'
it('recovers page figures from restored tutor answers using only current course sources', () => {
  const image = (id:string) => ['```aula-block',JSON.stringify({type:'image',source:{source:id,page:5},alt:'page'}),'```'].join('\n')
  const text = [image('gas'),image('gas'),image('missing')].join('\n')
  const t: TutorTranscript = {id:'t',title:'question',messages:[{role:'user',text,citations:[]},{role:'assistant',text,citations:[]}]}
  const result = resolveTranscriptFigures(t,[{id:'gas',title:'Lecture'}])
  expect(result.messages[0].citations).toEqual([])
  expect(result.messages[1].citations).toEqual([{title:'Lecture',sourceID:'gas',page:5}])
  expect(t.messages[1].citations).toEqual([])
})
