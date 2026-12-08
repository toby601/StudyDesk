import { lstat, readFile, readdir, mkdtemp, writeFile, realpath } from 'node:fs/promises'
import { join, relative, isAbsolute } from 'node:path'

import { decodeProgress } from '@shared/schema/progress'
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'

export const fields = ['topics', 'objectives', 'glossary', 'notes', 'attempts', 'reviews'] as const
export type Field = typeof fields[number]
export interface Recipe {
  api: 1
  id: string
  sections: Field[]
  format: 'markdown' | 'json'
}
export const standard: Recipe = { api: 1, id: 'course-notes', sections: ['topics', 'objectives', 'glossary'], format: 'markdown' }

async function read(file: string, limit: number) {
  const stat = await lstat(file)
  if (!stat.isFile() || stat.size > limit || stat.nlink !== 1) throw Error('Invalid or oversized file')
  return JSON.parse(await readFile(file, 'utf8'))
}
export async function recipe(file: string): Promise<Recipe> {
  return validate(await read(file, 8192))
}
function validate(r: Recipe): Recipe {
  if (r?.api !== 1 || typeof r.id !== 'string' || !/^[a-z][a-z0-9-]{0,47}$/.test(r.id)
    || !['markdown', 'json'].includes(r.format) || !Array.isArray(r.sections)
    || !r.sections.length || r.sections.some((s: Field) => !fields.includes(s))
    || new Set(r.sections).size !== r.sections.length || Object.keys(r).length !== 4)
    throw Error('Invalid StudyDesk plugin manifest (v1)')
  return r
}
export type Installed = { manifest: Recipe; enabled: boolean }

export function plugins(profile: string): Installed[] {
  try {
    const saved = JSON.parse(readFileSync(join(profile, 'export-plugins.json'), 'utf8'))
    return saved.map((item: Installed) => ({ manifest: validate(item.manifest), enabled: item.enabled === true }))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw error
  }
}

export function updatePlugins(profile: string, action: string, id: string, manifest?: Recipe) {
  const items = plugins(profile)
  const index = items.findIndex(item => item.manifest.id === id)
  if (action === 'install' && manifest && index < 0) {
    items.push({ manifest: validate(manifest), enabled: false })
  } else if (action === 'remove' && index >= 0) {
    items.splice(index, 1)
  } else if ((action === 'enable' || action === 'disable') && index >= 0) {
    items[index].enabled = action === 'enable'
  } else throw Error('Duplicate or unknown plugin')
  const file = join(profile, 'export-plugins.json')
  const temp = file + '.' + randomUUID()
  writeFileSync(temp, JSON.stringify(items), { flag: 'wx', mode: 0o600 })
  renameSync(temp, file)
}

const str = (v: unknown) => typeof v === 'string' ? v : ''
const list = (v: unknown) => Array.isArray(v) ? v : []
// Quote Markdown syntax, HTML, embeds and wikilinks from untrusted course text.
const md = (v: string) => v.replace(/\s+/g, ' ').trim().replace(/[!-/:-@[-`{-~]/g, '\\$&')

function project(p: Record<string, unknown>, r: Recipe, raw: unknown) {
  const title = str(p.title)
  if (!title) throw Error('Missing course title')
  const data: Record<string, unknown> = { title }
  const lines = ['# ' + md(title)]
  const progress = decodeProgress(raw ?? {})
  for (const field of r.sections) {
    if (field === 'notes') {
      data.notes = progress.notes
      for (const note of Object.values(progress.notes)) lines.push(md(note))
    } else if (field === 'attempts') {
      const attempts = progress.attempts.map(({ exerciseID, date, credit, hints }) => ({ exerciseID, date, credit, hints }))
      data.attempts = attempts
      for (const a of attempts) lines.push(md([a.exerciseID, a.date, a.credit, a.hints].join(' · ')))
    } else if (field === 'reviews') {
      const reviews = Object.entries(progress.cards).map(([id, card]) => ({ id, due: card.due }))
      data.reviews = reviews
      for (const card of reviews) lines.push(md(card.id + ' · ' + card.due))
    } else if (field === 'glossary') {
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

async function readCourse(packs: string, name: string, r: Recipe) {
  const p = await read(join(packs, name, 'pack.json'), 16 * 1024 * 1024)
  let progress: unknown
  if (r.sections.some(k => ['notes', 'attempts', 'reviews'].includes(k))) {
    try {
      progress = await read(join(packs, name, 'progress.json'), 64 * 1024 * 1024)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
  }
  return { p, progress }
}

export async function extensionCourses(root: string, sections: Field[]) {
  const packs = join(root, 'Packs')
  const stat = await lstat(packs).catch(error => {
    if (error.code !== 'ENOENT') throw error
  })
  if (!stat) return []
  if (!stat.isDirectory()) throw Error('Invalid Packs directory')
  const result: Record<string, unknown>[] = []
  const request: Recipe = { api: 1, id: 'extension', sections, format: 'json' }
  let bytes = 0
  for (const dir of await readdir(packs, { withFileTypes: true })) {
    if (!dir.isDirectory() || dir.name.startsWith('.')) continue
    const { p, progress } = await readCourse(packs, dir.name, request)
    const course = JSON.parse(project(p, request, progress))
    if (!sections.includes('topics')) delete course.title
    bytes += Buffer.byteLength(JSON.stringify(course))
    if (bytes > 512 * 1024) throw Error('Plugin data exceeds 512 KiB')
    result.push(course)
  }
  return result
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
    const { p, progress } = await readCourse(packs, dir.name, r)
    const name = 'course-' + (i + 1) + (r.format === 'json' ? '.json' : '.md')
    await writeFile(join(output, name), project(p, r, progress), { flag: 'wx', mode: 0o600 })
    index.push('- [' + md(str(p.title)) + '](' + name + ')')
  }
  await writeFile(join(output, 'Index.md'), index.join('\n'), { flag: 'wx', mode: 0o600 })
  return { path: output, count: dirs.length }
}
