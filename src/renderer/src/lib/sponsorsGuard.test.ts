// GitHub Sponsors se ofrece en un solo sitio: «Apoya a Aula», al final de Ajustes → Acerca de, y lib/supportLink.ts decide
// si se enseña (en la app del iPhone y el iPad, solo con la tienda de EE. UU.: guía 3.1.1(a) del App Store). Ni avisos, ni
// ventanas, ni el menú abriendo la web: si su dirección o SPONSORS_URL aparecen en otro sitio de la app, esto falla.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = join(__dirname, '..', '..', '..', '..')
const DEFINED = 'src/renderer/src/lib/supportLink.ts'
const SECTION = 'src/renderer/src/screens/settings/index.tsx'

/** El código de la app (escritorio, servidor y apps nativas), sin pruebas (las nativas, en _verify), compilados ni
 *  dependencias. */
function* files(dir: string): Generator<string> {
  for (const f of readdirSync(dir)) {
    if (f.startsWith('.') || f === 'node_modules' || f === 'build' || f === '_verify') continue
    const p = join(dir, f)
    if (statSync(p).isDirectory()) yield* files(p)
    else if (/\.(tsx?|m?js|json|html|swift|java)$/.test(f) && !/\.test\.tsx?$/.test(f)) yield p
  }
}

const app = ['src', 'native', 'server'].flatMap((d) => [...files(join(ROOT, d))]).map((p) => ({ path: relative(ROOT, p).split(sep).join('/'), text: readFileSync(p, 'utf8') }))
const using = (pattern: RegExp): string[] => app.filter((f) => pattern.test(f.text)).map((f) => f.path).sort()

describe('GitHub Sponsors, solo en «Apoya a Aula»', () => {
  it('la dirección solo está escrita en lib/supportLink.ts', () => {
    expect(using(/github\.com\/sponsors/i)).toEqual([DEFINED])
  })

  it('StudyDesk does not advertise funding links in settings', () => {
    expect(using(/\bSPONSORS_URL\b/)).toEqual([DEFINED])
    expect(app.find(f => f.path === SECTION)?.text).toContain("link('source'")
  })
})
