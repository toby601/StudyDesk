import { expect, it } from 'vitest'
import { applyEngineLanguage } from './language'
import { tr } from './math/core/i18n'

it('localizes numeric feedback without leaking Chinese across language changes', () => {
  const key = 'Estás a 1 de distancia de la respuesta: revisa el último paso (¿sumaste o restaste 1 de más?).'
  applyEngineLanguage('system', 'zh-CN')
  expect(tr(key)).toContain('相差 1')
  applyEngineLanguage('es')
  expect(tr(key)).toBe(key)
  applyEngineLanguage('en')
  expect(tr(key)).toContain('1 away')
})
