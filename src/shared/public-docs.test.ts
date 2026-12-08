// Lo que se publica con Aula (README, avisos legales, plantillas, datos de prueba) dice lo que hace la app y no lleva
// datos de nadie. Ids de la auditoría A6.
import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const ROOT = join(__dirname, '../..')
const read = (p: string): string => readFileSync(join(ROOT, p), 'utf8')

/** Archivos de texto bajo esas carpetas (sin node_modules, out ni release). */
function textFiles(dirs: string[]): string[] {
  const out: string[] = []
  const walk = (d: string): void => {
    for (const n of readdirSync(d)) {
      // work/: las cachés del vídeo (no van al repositorio)
      if (n === 'node_modules' || n === 'out' || n === 'release' || n === 'work' || n.startsWith('.')) continue
      const p = join(d, n)
      if (statSync(p).isDirectory()) walk(p)
      else if (/\.(ts|tsx|mjs|js|json|md|ics|html|txt|yml)$/.test(n)) out.push(p)
    }
  }
  for (const d of dirs) walk(join(ROOT, d))
  return out
}

describe('datos de prueba sin datos reales (A6-P1-1)', () => {
  it('los Canvas de pruebas y ejemplos son de mentira: solo subdominios de ejemplo de instructure.com', () => {
    // un Canvas es <centro>.instructure.com: el de verdad de alguien dice dónde estudia
    const allowed = new Set(['uni', 'school', 'u', 'x', 'other', 'example', 'canvas', 'tuuniversidad', 'youruniversity'])
    const found: string[] = []
    for (const f of textFiles(['src', 'tests', 'resources', 'docs', 'scripts'])) {
      for (const m of readFileSync(f, 'utf8').matchAll(/\b([a-z0-9-]+)\.instructure\.com\b/gi)) {
        if (!allowed.has(m[1].toLowerCase())) found.push(`${relative(ROOT, f)}: ${m[0]}`)
      }
    }
    expect(found).toEqual([])
  })
})

describe('licencia y avisos (A6-P1-4, A6-P1-5)', () => {
  it('NOTICE.md lleva el copyright, la falta de garantía y los términos del §7(e) y §7(c), y viaja con la app', () => {
    const notice = read('NOTICE.md')
    expect(notice).toContain('Copyright © 2026 Luum Labs')
    expect(notice).toMatch(/WITHOUT ANY WARRANTY/)
    expect(notice).toMatch(/version 3 only/)
    expect(notice).toMatch(/section 7\(e\)/)
    expect(notice).toMatch(/section 7\(c\)/)
    expect(notice).toMatch(/Unmodified copies may keep the name/)
    expect(read('electron-builder.yml')).toMatch(/- \{ from: NOTICE\.md, to: NOTICE\.md \}/)
    // LICENSE.md se queda con el texto puro (GitHub lo detecta como agpl-3.0)
    expect(read('LICENSE.md')).toMatch(/^\s*GNU AFFERO GENERAL PUBLIC LICENSE\s+Version 3, 19 November 2007/)
    expect(read('LICENSE.md')).not.toMatch(/Luum Labs/)
  })

  it('README, CONTRIBUTING y THIRD_PARTY_NOTICES remiten a NOTICE.md y ya no dicen que el icono «no va incluido»', () => {
    for (const f of ['README.md', 'README.es.md', 'CONTRIBUTING.md', 'THIRD_PARTY_NOTICES.md']) expect(read(f), f).toContain('NOTICE.md')
    expect(read('README.md')).not.toMatch(/aren't included/)
    expect(read('README.es.md')).not.toMatch(/no van incluidos/)
    expect(read('CONTRIBUTING.md')).not.toMatch(/aren't covered by the license as trademarks/)
  })

  it('links the license, terms and source build instructions in both languages', () => {
    for (const file of ['README.md', 'README.en.md']) {
      for (const link of ['(LICENSE.md)', '(NOTICE.md)', '(PUBLIC_BUILD.md)', '(THIRD_PARTY_NOTICES.md)'])
        expect(read(file)).toContain(link)
    }
    expect(read('StudyDesk-Guide.txt')).toContain('StudyDesk-source.zip')
  })

  it('keeps the contribution license and privacy requirements', () => {
    for (const term of ['AGPL-3.0-only', 'NOTICE.md', '第三方署名', '私钥', 'SECURITY.md'])
      expect(read('CONTRIBUTING.md')).toContain(term)
  })

  it('THIRD_PARTY_NOTICES: los logos no son de la licencia de Aula y el MIT de los de OpenAI va con ellos (A6-P2-11)', () => {
    const n = read('THIRD_PARTY_NOTICES.md')
    expect(n).toMatch(/These logo drawings are not covered by Aula's license/)
    expect(n).toMatch(/## OpenAI Cookbook \(MIT\)/)
    expect(n).toMatch(/aren't copyrightable/)
    expect(n).toMatch(/libappindicator/)
  })
})

describe('README coherente con la release (A6-P2-7, A6-P2-19)', () => {
  // el corto está ahora en docs/FEATURES*.md (el README se quedó con la demo de 90 s)
  it('el corto no descarga el máster de 256 MB: enlaza al corte web y dice cuánto pesa', () => {
    for (const f of ['docs/FEATURES.md', 'docs/FEATURES.es.md']) {
      const md = read(f)
      expect(md, f).not.toMatch(/releases\/download\/v[\d.]+\/Aula-film\.mp4/)
      expect(md, f).toMatch(/releases\/download\/v[\d.]+\/Aula-film-web\.mp4/)
      // dice cuánto pesa (el corte web, ≤ 27 MB)
      expect(md, f).toMatch(/\b(1\d|2[0-7]) MB\b/)
    }
  })

  it('documents a compatible Node version for Windows builds', () => {
    expect(JSON.parse(read('package.json')).engines.node).toContain('>=22.12.0')
    expect(read('PUBLIC_BUILD.md')).toContain('Node 24.20+')
    expect(read('CONTRIBUTING.md')).toContain('PUBLIC_BUILD.md')
  })
})

describe('StudyDesk Windows distribution', () => {
  it('documents feedback and redaction before sharing logs', () => {
    const guide = read('StudyDesk-Guide.txt')
    expect(guide).toContain('设置 → 关于 → 问题反馈')
    expect(guide).toContain('日志原件')
  })
  it('ships the Windows guide and matching source with the package', () => {
    const script = read('scripts/build/public_rc.py')
    for (const name of ['StudyDesk-source.zip', 'StudyDesk-Guide.txt', 'NOTICE.md', 'THIRD_PARTY_LICENSES.txt'])
      expect(script).toContain(name)
    expect(read('PUBLIC_BUILD.md')).toContain(read('VERSION').trim())
  })
  it('PUBLISHING no manda a --only para añadir la .deb a una versión ya etiquetada', () => {
    const p = read('docs/PUBLISHING.md')
    expect(p).not.toMatch(/so you can add the `\.deb` later/)
    expect(p).toMatch(/### Adding a `\.deb` to a published release/)
    const section = p.split('### Adding a `.deb` to a published release')[1]?.split('\n## ')[0] ?? ''
    // La receta usa el código etiquetado y crea solo la .deb, sin publicar lo que genere el builder.
    expect(section).toMatch(/git worktree add \S+ v\d+\.\d+\.\d+/)
    expect(section).toMatch(/npx electron-builder --linux deb[^\n]*--publish never/)
    // Un archivo explícito: ni globs, ni AppImages, ni feeds que sustituyan la actualización publicada.
    const uploads = section.split('\n').filter((line) => line.startsWith('gh release upload ')).map((line) => line.split('#')[0].trim())
    expect(uploads).toHaveLength(1)
    expect(uploads[0]).toMatch(/^gh release upload v\d+\.\d+\.\d+ [^\s*?{}]+\.deb -R [^\s]+$/)
    expect(section).toMatch(/Never upload the\s+`latest-linux\.yml`/)
    expect(section).toMatch(/Don't use\s+`scripts\/release-local\.sh --only linux`/)
  })

  it('documents bundled source in each release language', () => {
    const notes = read('docs/release-notes/' + read('VERSION').trim() + '.md')
    for (const lang of ['en', 'es']) {
      const section = notes.split('<!-- lang:' + lang + ' -->')[1]
      expect(section.split('<!--')[0]).toContain('StudyDesk-source.zip')
    }
  })
})

describe('política de privacidad y soporte (App Store 5.1.1(i))', () => {
  it('las dos páginas tienen su mitad en español, a la que lleva el ancla #español', () => {
    for (const f of ['docs/PRIVACY.md', 'docs/SUPPORT.md']) expect(read(f), f).toMatch(/^## Español$/m)
  })

  it('routes security reports to the fork rather than upstream', () => {
    for (const file of ['README.md', 'README.en.md']) {
      expect(read(file)).toContain('toby601/StudyDesk/issues')
      expect(read(file)).toContain('(SECURITY.md)')
    }
  })
})
