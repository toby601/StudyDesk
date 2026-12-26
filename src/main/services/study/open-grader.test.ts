import { describe, expect, it } from 'vitest'
import { makeExercise } from '@shared/schema/exercises'
import { gradeOpenAnswer, setOpenGraderModel } from './open-grader'
import { AIError } from '../ai'
import { MockChatModel, step } from '../ai/testing/mocks'

const ex = makeExercise({ id: 'pressure', skill: 'units', prompt: [{ id:'p', type:'text', md:'SI unit of pressure?' }],
  answer: { kind: 'open', modelAnswer: 'Pa', rubric: [{text:'Unit',points:1}] } })
const ok = step({text:'{"criteria":[{"index":1,"points":1}],"feedback":"OK"}'})
const grade = (text = 'pascal', timeoutSec = 10) => gradeOpenAnswer(ex, text, { language:'English', timeoutSec })

describe('open grading resilience', () => {
  it('accepts exact case-sensitive matches locally, with no AI connection', async () => {
    setOpenGraderModel(async () => { throw new AIError('missingKey', 'No connection') })
    expect((await grade(' Pa ')).grade.credit).toBe(1)
    await expect(grade('pA')).rejects.toMatchObject({ code:'needs_ai' })
  })
  it('retries a network failure or incomplete rubric once', async () => {
    for (const first of [{fail:new AIError('network','offline')}, step({text:'{"criteria":[]}'})]) {
      const m = new MockChatModel([first,ok])
      setOpenGraderModel(async () => m)
      expect((await grade()).grade.credit).toBe(1)
      expect(m.callCount).toBe(2)
    }
  })
  it('never invents a score after two incomplete reviews', async () => {
    const m = new MockChatModel([step({text:'{}'}),step({text:'{}'}),ok])
    setOpenGraderModel(async () => m)
    await expect(grade()).rejects.toMatchObject({code:'ai_bad_response'})
    expect(m.callCount).toBe(2)
  })
  it('includes discovery and stalled model calls in one deadline', async () => {
    setOpenGraderModel(() => new Promise(() => {}))
    await expect(grade('pascal',0.08)).rejects.toMatchObject({code:'ai_timeout'})
    const m = new MockChatModel([{hang:true},ok])
    setOpenGraderModel(async () => m)
    await expect(grade('pascal',0.1)).rejects.toMatchObject({code:'ai_timeout'})
    expect(m.callCount).toBe(1)
  })
  it('does not retry authentication failures', async () => {
    const m = new MockChatModel([{fail:new AIError('notLoggedIn','login')},ok])
    setOpenGraderModel(async () => m)
    await expect(grade()).rejects.toMatchObject({kind:'notLoggedIn'})
    expect(m.callCount).toBe(1)
    setOpenGraderModel(null)
  })
})

