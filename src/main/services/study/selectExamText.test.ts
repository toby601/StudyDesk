import {expect,it} from 'vitest'
import {selectExamText} from './selectExamText'
const text=['Exam 2025','9. Earlier','10. Gas 1.5 L','11. Ratio','12. Piston','13. Other'].join('\n')
it('limits extraction to the chosen consecutive items',()=>{
  expect(selectExamText(text,'10–12')).toBe('10. Gas 1.5 L\n\n11. Ratio\n\n12. Piston')
  expect(selectExamText(text,'11')).toBe('11. Ratio')
  expect(selectExamText(text)).toBe(text)
})
it('rejects ambiguous, missing and invalid ranges before AI processing',()=>{
  for(const r of ['8-10','12-10','1-21','1,3'])expect(()=>selectExamText(text,r)).toThrow()
  expect(()=>selectExamText(text+'\n11. Again','11')).toThrow()
})
