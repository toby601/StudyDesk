import { afterEach, expect, it } from 'vitest'
import { setAILocale } from '@shared/ai/i18n'
import { decodeRequest, encodeRequest, makeRequest } from './model'
import { systemPrompt } from './prompts'

afterEach(() => setAILocale('es'))

it('keeps bilingual exercise rules after a saved run is resumed', () => {
  setAILocale('zh')
  const request = makeRequest({ packID: 'gas', title: 'Gas law', language: 'zh-Hans', mixedStudyLanguage: true })
  const restored = decodeRequest(encodeRequest(request))!
  expect(restored.mixedStudyLanguage).toBe(true)
  const prompt = systemPrompt('author', restored)
  expect(prompt).toContain('English question stems')
  expect(prompt).toContain('Simplified Chinese instruction')
  expect(prompt).toMatch(/monitor: write those in \*\*Simplified Chinese\*\*/)
  expect(systemPrompt('author', { ...restored, mixedStudyLanguage: false })).not.toContain('English question stems')
})
