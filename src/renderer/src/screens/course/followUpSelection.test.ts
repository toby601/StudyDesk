import { describe, expect, it } from 'vitest'
import type { TutorTranscript } from '@shared/ipc/courses'
import { followUpSelection } from './followUpSelection'

const msg = (role: 'user'|'assistant', text: string): TutorTranscript['messages'][number] => ({role,text,citations:[]})
const thread = (...messages: TutorTranscript['messages']): TutorTranscript => ({id:'t1',title:'Work',messages})

describe('transcript excerpts', () => {
  it('uses only the nearest original question and selected answer', () => {
    const t = thread(msg('user','older question'), msg('assistant','older reply'), msg('user','current question'), msg('assistant','current answer'),msg('user','later question'))
    expect(followUpSelection(t,3)).toBe('Q: current question\nA: current answer')
    expect(followUpSelection(t,2)).toBe('')
    expect(followUpSelection(t,9)).toBe('')
  })
  it('keeps the citation with a bounded preview for long Unicode replies', () => {
    const answer=msg('assistant','😀'.repeat(1200)+'END')
    answer.citations=[{title:'Lecture',page:23}]
    const text=followUpSelection(thread(msg('user','q'.repeat(500)),answer),1)
    expect(Array.from(text)).toHaveLength(800)
    expect(text).toContain('…')
    expect(text).toMatch(/END\nLecture, p\. 23$/)
    expect(Array.from(text).some(c=>c.length===1 && /[\uD800-\uDFFF]/.test(c))).toBe(false)
  })
  it('retains the original reference once over consecutive follow-ups', () => {
    let previous = 'Original problem: ' + '😀'.repeat(450) + ' 81 J, p. 23'
    for (let round = 0; round < 4; round++) {
      const question = {...msg('user', 'q'.repeat(300)), followUpExcerpt:previous}
      const answer = {...msg('assistant', '16 J ' + '😀'.repeat(700)), citations:[{title:'Lecture',page:23}]}
      previous = followUpSelection(thread(question,answer),1)
      expect(Array.from(previous)).toHaveLength(800)
      expect(previous.split('Earlier excerpt:')).toHaveLength(2)
      expect(previous).toContain('Original problem:')
      expect(previous).toContain('81 J, p. 23')
      expect(previous).toContain('A: 16 J')
      expect(previous).toMatch(/Lecture, p\. 23$/)
    }
  })
  it('handles answer-only and empty records', () => {
    expect(followUpSelection(thread(msg('assistant','hello')),0)).toBe('A: hello')
    expect(followUpSelection(thread(msg('assistant',' ')),0)).toBe('')
  })
})
