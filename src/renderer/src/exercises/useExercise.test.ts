import { expect, it, vi } from 'vitest'
import { makeExercise } from '@shared/schema/exercises'
import { makeResult } from './types'
import { useExercise } from './useExercise'

// One hook instance, render again after each action.
const state = vi.hoisted(() => ({ cursor: 0, slots: [] as unknown[], key: '', cleanup: undefined as undefined | (() => void) }))
vi.mock('@renderer/i18n', () => ({default:{language:'zh'}}))
vi.mock('react', () => ({
  useRef: (current: unknown) => state.slots[state.cursor++] ??= {current},
  useState: (init: () => unknown) => {
    const i = state.cursor++
    return [state.slots[i] ??= init(), (v: unknown) => { state.slots[i] = v }]
  },
  useEffect: (fn: () => void | (() => void), deps: unknown[]) => {
    const key = String(deps[0])
    if (key !== state.key) { state.cleanup?.(); state.key = key; state.cleanup = fn() || undefined }
  },
  useMemo: (fn: () => unknown) => fn(),
  useCallback: (fn: unknown) => fn
}))

it('keeps the answer through a timeout and records only the successful retry', async () => {
  const ex = makeExercise({id:'unit', skill:'physics', answer:{kind:'open',modelAnswer:'J',rubric:[]}})
  const onFirstResult = vi.fn()
  const gradeOpen = vi.fn().mockRejectedValueOnce({code:'ai_timeout'}).mockResolvedValueOnce(makeResult('correct',1))
  const render = () => {
    state.cursor = 0
    return useExercise(ex,{mode:'guided',gradeOpen,onFirstResult})
  }
  render().edit(d => ({...d,text:'joule'}))
  render().submit()
  render().submit()
  render().reveal()
  await Promise.resolve()
  expect(gradeOpen).toHaveBeenCalledTimes(1)
  expect(onFirstResult).not.toHaveBeenCalled()
  expect(render().selfReview).toBe(false)
  expect(render().run).toMatchObject({gradeFailure:'timeout',attempts:0,grading:false,draft:{text:'joule'}})
  expect(render().canCheck).toBe(true)
  render().submit()
  await Promise.resolve()
  expect(render().run.attempts).toBe(1)
  expect(onFirstResult).toHaveBeenCalledTimes(1)
  expect(render().finished).toBe(true)
})

