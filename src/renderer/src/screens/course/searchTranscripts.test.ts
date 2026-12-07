import { expect, it } from 'vitest'
import type { TutorTranscript } from '@shared/ipc/courses'
import { searchTranscripts } from './searchTranscripts'

const thread: TutorTranscript = { id:'a', title:'第一题', messages:[
  {role:'user', text:'What about [2]? ', followUpExcerpt:'Original 🔎 question', citations:[]},
  {role:'assistant', text:'实验样品 Secondary streams', citations:[{title:'Work and Energy',page:19}]}
]}
it('searches literal text, excerpts and citation pages while keeping the original display case', () => {
  for (const [query,match] of [['[2]','[2]'], ['🔎','🔎'], ['p. 19','p. 19'], ['ＳＥＣＯＮＤＡＲＹ  streams','Secondary streams']]) {
    expect(searchTranscripts([thread],query)[0]?.hit?.match).toBe(match)
  }
  expect(searchTranscripts([thread],'.*')).toEqual([])
})
it('keeps the list intact when cleared and returns each conversation once', () => {
  expect(searchTranscripts([thread],'   ')).toEqual([{thread}])
  expect(searchTranscripts([thread],'第一题')).toEqual([{thread}])
  expect(searchTranscripts([thread],'e')).toHaveLength(1)
})
