import { test, expect } from 'playwright/test'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'
import { go, homeWithDemoCourse, launch, readJSON } from './helpers'

test('wrong answer, contextual tutor, card rating and restart', async () => {
  test.setTimeout(150_000)
  const home = homeWithDemoCourse()
  const id = 'exam-2-math112'
  const progress = () => readJSON<{attempts: unknown[], mistakes: unknown[], cards: Record<string,unknown>}>(join(home,'Packs',id,'progress.json'))
  const errors: string[] = []
  const { app, page } = await launch({ home })
  try {
    page.on('pageerror', e => errors.push(e.message))
    await go(page, { name:'study', id, mode:'practice', skill:'exact-trig-values' })
    const answer = page.locator('main input:visible').first()
    await answer.fill('12345')
    await answer.press('Enter')
    await expect(page.getByRole('button',{name:'Explain my mistake'})).toBeVisible()
    await expect.poll(()=>progress().mistakes?.length ?? 0).toBeGreaterThan(0)
    await page.getByRole('button',{name:'Explain my mistake'}).click()
    await expect(page.locator('[data-tutor-looking]')).toHaveText(/^Looking at: .+/)
    await expect(page.locator('[data-role="assistant"]').first()).toBeVisible({timeout:45000})
    await page.keyboard.press('Escape')
    await go(page, {name:'study', id, mode:'cards'})
    await page.getByRole('button',{name:/Flip/}).first().click()
    await page.getByRole('button',{name:/Good/}).first().click()
    await expect.poll(()=>Object.keys(progress().cards ?? {}).length).toBeGreaterThan(0)
    expect(errors).toEqual([])
  } finally { await app.close() }
  const before = progress()
  expect(before.attempts.length).toBeGreaterThan(0)
  const again = await launch({home})
  try {
    await go(again.page, {name:'course',id})
    await expect(again.page.locator('main')).toBeVisible()
    for (const k of ['cards','attempts','mistakes'] as const) expect(progress()[k]).toEqual(before[k])
  } finally { await again.app.close() }
  if (process.env.STUDYDESK_QA_MARKER) writeFileSync(process.env.STUDYDESK_QA_MARKER,home)
})
