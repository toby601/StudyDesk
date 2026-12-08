import { describe, expect, it, vi } from 'vitest'
import type { MenuItemConstructorOptions } from 'electron'

const { emit, shell } = vi.hoisted(() => ({ emit: vi.fn(), shell: { openExternal: vi.fn(), openPath: vi.fn() } }))
vi.mock('electron', () => ({ app: {}, Menu: {}, shell }))
vi.mock('@main/services/settings', () => ({ getSettings: () => ({ general: { language: 'en' } }), onSettingsChange: () => undefined }))
vi.mock('./rpc', () => ({ emit }))
vi.mock('./window', () => ({ getMainWindow: () => null }))
vi.mock('./visibility', () => ({ reveal: () => undefined }))

describe('menú de la app', () => {
  it('en macOS lleva los Servicios del sistema (sobre el texto seleccionado); en Windows y Linux no hay menú Aula', async () => {
    const { buildMenuTemplate } = await import('./menu')
    const appMenu = (platform: NodeJS.Platform, lang: 'es' | 'en') => {
      const first = buildMenuTemplate(lang, platform, false)[0]
      return Array.isArray(first.submenu) ? first.submenu : []
    }
    expect(appMenu('darwin', 'es').find((i) => i.role === 'services')?.label).toBe('Servicios')
    expect(appMenu('darwin', 'en').find((i) => i.role === 'services')?.label).toBe('Services')
    for (const platform of ['win32', 'linux'] as const) {
      const all = buildMenuTemplate('es', platform, false).flatMap((m) => (Array.isArray(m.submenu) ? m.submenu : []))
      expect(all.some((i) => i.role === 'services')).toBe(false)
    }
  })
})

describe('panel Acerca de (A6-P1-4)', () => {
  it('copyright, AGPL v3 y sin garantía, en inglés y en español', async () => {
    const { aboutCopyright } = await import('./menu')
    expect(aboutCopyright('en')).toBe('Copyright © 2026 Luum Labs\nFree software under the GNU AGPL v3 · No warranty')
    expect(aboutCopyright('es')).toBe('Copyright © 2026 Luum Labs\nSoftware libre con la licencia GNU AGPL v3 · Sin ninguna garantía')
  })
})

describe('StudyDesk help menu', () => {
  it('opens the bundled guide without navigating to another site', async () => {
    const { buildMenuTemplate } = await import('./menu')
    const labels = { es: 'Guía de StudyDesk…', en: 'StudyDesk Guide…', zh: '使用、隐私与反馈…' }
    vi.stubGlobal('process', { ...process, resourcesPath: 'resources' })
    try {
      for (const platform of ['darwin', 'win32', 'linux'] as const) {
        for (const lang of ['es', 'en', 'zh'] as const) {
          const help = buildMenuTemplate(lang, platform, false).find(m => m.role === 'help')
          const items: MenuItemConstructorOptions[] = Array.isArray(help?.submenu) ? help.submenu : []
          expect(items[0].label).toBe(labels[lang])
          shell.openPath.mockClear()
          shell.openExternal.mockClear()
          items[0].click?.({} as never, undefined, {} as never)
          expect(shell.openPath).toHaveBeenCalledWith(expect.stringMatching(/StudyDesk-Guide\.txt$/))
          expect(shell.openExternal).not.toHaveBeenCalled()
        }
      }
    } finally { vi.unstubAllGlobals() }
  })
})
