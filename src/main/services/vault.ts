import { lstat, readFile, readdir, mkdtemp, writeFile, realpath } from 'node:fs/promises'
import { join, relative, isAbsolute } from 'node:path'

const fields = ['topics', 'objectives', 'glossary'] as const
type Field = typeof fields[number]
export interface Recipe {
  api: 1
  id: string
  sections: Field[]
  format: 'markdown' | 'json'
}
export const standard: Recipe = { api: 1, id: 'course-notes', sections: [...fields], format: 'markdown' }

async function read(file: string, limit: number) {
  const stat = await lstat(file)
  if (!stat.isFile() || stat.size > limit || stat.nlink !== 1) throw Error('Invalid or oversized file')
  return JSON.parse(await readFile(file, 'utf8'))
}
export async function recipe(file: string): Promise<Recipe> {
  const r = await read(file, 8192)
  if (r?.api !== 1 || typeof r.id !== 'string' || !/^[a-z][a-z0-9-]{0,47}$/.test(r.id)
    || !['markdown', 'json'].includes(r.format) || !Array.isArray(r.sections)
    || !r.sections.length || r.sections.some((s: Field) => !fields.includes(s))
    || new Set(r.sections).size !== r.sections.length || Object.keys(r).length !== 4)
    throw Error('Invalid StudyDesk plugin manifest (v1)')
  return r
}
const str = (v: unknown) => typeof v === 'string' ? v : ''
const list = (v: unknown) => Array.isArray(v) ? v : []
// Quote Markdown syntax, HTML, embeds and wikilinks from untrusted course text.
const md = (v: string) => v.replace(/\s+/g, ' ').trim().replace(/[!-/:-@[-`{-~]/g, '\\$&')

function project(p: Record<string, unknown>, r: Recipe) {
  const title = str(p.title)
  if (!title) throw Error('Missing course title')
  const data: Record<string, unknown> = { title }
  const lines = ['# ' + md(title)]
  for (const field of r.sections) {
    if (field === 'glossary') {
      const terms = list(p.glossary).map(g => ({ term: str(g?.term), definition: str(g?.definition) }))
      data.glossary = terms
      for (const g of terms) lines.push('**' + md(g.term) + '**  ' + md(g.definition))
    } else if (field === 'topics') {
      const topics = list(p.skills).map(s => ({ title: str(s?.title), summary: str(s?.summary) }))
      data.topics = topics
      for (const t of topics) lines.push('## ' + md(t.title), md(t.summary))
    } else {
      const goals = list(p.skills).flatMap(s => list(s?.objectives).map(str)).filter(Boolean)
      data.objectives = goals
      lines.push(goals.map(g => '- [ ] ' + md(g)).join('\n'))
    }
  }
  return r.format === 'json' ? JSON.stringify(data, null, 2) : lines.join('\n\n')
}

export async function exportVault(root: string, parent: string, r: Recipe) {
  const packs = join(root, 'Packs')
  const dest = await realpath(parent)
  const rel = relative(await realpath(root), dest)
  if (!rel || (!isAbsolute(rel) && !/^\.\.([\\/]|$)/.test(rel))) throw Error('Choose a folder outside StudyDesk')
  if (!(await lstat(packs)).isDirectory()) throw Error('Invalid Packs directory')
  const dirs = (await readdir(packs, { withFileTypes: true })).filter(d => d.isDirectory() && !d.name.startsWith('.'))
  if (!dirs.length) throw Error('No courses')
  const output = await mkdtemp(join(dest, 'StudyDesk-'))
  const index = ['# StudyDesk']
  for (const [i, dir] of dirs.entries()) {
    const p = await read(join(packs, dir.name, 'pack.json'), 16 * 1024 * 1024)
    const name = 'course-' + (i + 1) + (r.format === 'json' ? '.json' : '.md')
    await writeFile(join(output, name), project(p, r), { flag: 'wx', mode: 0o600 })
    index.push('- [' + md(str(p.title)) + '](' + name + ')')
  }
  await writeFile(join(output, 'Index.md'), index.join('\n'), { flag: 'wx', mode: 0o600 })
  return { path: output, count: dirs.length }
}
