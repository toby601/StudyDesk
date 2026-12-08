import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve, relative, sep } from 'node:path'
import { createHash, randomBytes } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { defaultSettings } from '@shared/settings'
import { parseDraftFile } from '@shared/draftAttachment'
import { draftPath } from '../draftAttachments'
import { zipDirectory, extractZip } from '../store/packZip'
import { includedInExport } from './data'

const valid = (id: string) => /^\d{13}-[a-f0-9]{12}$/.test(id)
const shelf = (base: string) => base + '-libraries'
const marker = (base: string) => join(base, '.active-library')
export function location(base: string, id: string) {
  if (!valid(id)) return base
  const ref = join(shelf(base), id + '.location')
  if (!existsSync(ref)) return join(shelf(base), id)
  const path = readFileSync(ref, 'utf8')
  if (resolve(path) !== path || lstatSync(path).isSymbolicLink() ||
      readFileSync(join(path, '.studydesk-id'), 'utf8') !== id) throw Error('Invalid library')
  return path
}

export function registerLibrary(base: string, path: string, create: boolean) {
  const folder = resolve(path)
  if (!lstatSync(folder).isDirectory()) throw Error('Invalid folder')
  const tag = join(folder, '.studydesk-id')
  const settings = join(folder, 'settings.json')
  if (create) {
    if (readdirSync(folder).length) throw Error('请选择空文件夹 / Choose an empty folder')
    const id = Date.now() + '-' + randomBytes(6).toString('hex')
    writeFileSync(settings, JSON.stringify(defaultSettings()), { flag: 'wx' })
    try {
      writeFileSync(tag, id, { flag: 'wx' })
    } catch (error) {
      rmSync(settings)
      throw error
    }
  }
  if (!existsSync(tag) || !lstatSync(tag).isFile() || lstatSync(tag).size > 40 ||
      !existsSync(settings) || !lstatSync(settings).isFile()) throw Error('请选择 StudyDesk 资料库 / Select a StudyDesk library')
  const id = readFileSync(tag, 'utf8')
  if (!valid(id) || JSON.parse(readFileSync(settings, 'utf8'))?.version !== 2) throw Error('Invalid StudyDesk library')
  mkdirSync(shelf(base), { recursive: true })
  const ref = join(shelf(base), id + '.location')
  if (existsSync(join(shelf(base), id))) throw Error('Duplicate library ID')
  if (existsSync(ref)) {
    const previous = readFileSync(ref, 'utf8')
    if (previous === folder) return id
    if (existsSync(previous)) throw Error('同一资料库已在其他位置打开 / Duplicate library ID')
  }
  const temp = ref + '.' + randomBytes(6).toString('hex')
  writeFileSync(temp, folder, { flag: 'wx' })
  renameSync(temp, ref)
  return id
}

export function libraries(base: string) {
  const folder = shelf(base)
  if (!existsSync(folder) || lstatSync(folder).isSymbolicLink()) return []
  const ids = new Set<string>()
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const id = entry.isDirectory() ? entry.name : entry.name.replace(/\.location$/, '')
    if (!valid(id)) continue
    try {
      const path = location(base, id)
      if (lstatSync(path).isDirectory() && existsSync(join(path, 'settings.json'))) ids.add(id)
    } catch { /* disconnected drive */ }
  }
  return [...ids].sort().reverse()
}
export function libraryRoot(base: string) {
  return activeLibrary(base).root
}
export function activeLibrary(base: string) {
  try {
    const id = readFileSync(marker(base), 'utf8')
    if (libraries(base).includes(id)) {
      const root = location(base, id)
      const profile = root === join(shelf(base), id) ? root : join(base + '-profiles', id)
      return { root, profile }
    }
  } catch { /* original library */ }
  return { root: base, profile: base }
}
export function chooseLibrary(base: string, id: string) {
  if (id && !libraries(base).includes(id)) throw Error('资料库不存在')
  mkdirSync(base, { recursive: true })
  writeFileSync(marker(base), id)
}

const keyPattern = /^(?:studydesk\.composer\.v1:|tutor\.active\.|studydesk\.exam\.v1:)[\w.@-]{1,200}$/
function validate(entries: unknown) {
  if (!Array.isArray(entries) || JSON.stringify(entries).length > 10_000_000) throw Error('备份索引无效')
  const tokens = new Set<string>()
  for (const pair of entries) {
    if (!Array.isArray(pair) || pair.length !== 2 || typeof pair[0] !== 'string' || !keyPattern.test(pair[0]) || typeof pair[1] !== 'string') throw Error('备份记录无效')
    if (pair[0].startsWith('studydesk.composer.')) {
      const draft = JSON.parse(pair[1])
      if (typeof draft.text !== 'string' || !Array.isArray(draft.mentions) || !Array.isArray(draft.reattach) || (draft.snapshots && !Array.isArray(draft.snapshots))) throw Error('草稿格式错误')
      for (const token of draft.snapshots ?? []) {
        if (!parseDraftFile(token)) throw Error('附件引用无效')
        tokens.add(token)
      }
    }
  }
  return tokens
}
async function digest(path: string) {
  const h = createHash('sha256')
  for await (const chunk of createReadStream(path)) h.update(chunk)
  return h.digest('hex')
}
export async function backupLibrary(root: string, dest: string, entries: unknown) {
  const files = []
  for (const token of validate(entries)) {
    const source = draftPath(token)
    const { id } = parseDraftFile(token)!
    files.push({ token, source, name: 'DraftPayload/' + id + '.bin', hash: await digest(source) })
  }
  const manifest = { version: 1, entries, files: files.map(({ token, hash }) => ({ token, hash })) }
  const settings = existsSync(join(root, 'settings.json')) ? JSON.parse(readFileSync(join(root, 'settings.json'), 'utf8')) : defaultSettings()
  // Portable model preferences, never local executables, API headers or login state.
  const portable = { version: 2, general: settings.general, appearance: settings.appearance, data: settings.data, onboarded: true,
    ai: { activeProvider: settings.ai?.activeProvider, providers: (settings.ai?.providers ?? []).map((p: any) => ({ id: p.id, kind: p.kind, label: p.label, model: p.model, reasoning: p.reasoning })) } }
  await zipDirectory(resolve(root), dest, rel => includedInExport(rel) && rel !== 'settings.json' && resolve(root, rel) !== resolve(dest), [
    { name: 'settings.json', bytes: Buffer.from(JSON.stringify(portable)) },
    { name: 'StudyDesk.json', bytes: Buffer.from(JSON.stringify(manifest)) }, ...files
  ])
}
export async function restoreLibrary(base: string, archive: string, destination?: string) {
  const folder = destination ?? shelf(base)
  mkdirSync(folder, { recursive: true })
  if (lstatSync(folder).isSymbolicLink()) throw Error('资料库目录不可用')
  const stage = mkdtempSync(join(folder, '.restore-'))
  try {
    await extractZip(archive, stage, { maxEntries: 100000, maxArchiveBytes: 1024 ** 3, maxTotalBytes: 4 * 1024 ** 3 })
    const names = readdirSync(stage)
    if (names.length !== 1) throw Error('请选择完整的 StudyDesk 备份')
    const root = join(stage, names[0])
    const read = (name: string) => JSON.parse(readFileSync(join(root, name), 'utf8'))
    const manifest = read('StudyDesk.json')
    if (manifest.version !== 1 || !Array.isArray(manifest.files)) throw Error('备份版本不支持')
    const tokens = validate(manifest.entries)
    const scan = (dir: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, e.name)
        const rel = relative(root, path).split(sep).join('/')
        if (rel === 'StudyDesk.json' || rel === 'DraftPayload') continue
        if (!includedInExport(rel) || e.isSymbolicLink()) throw Error('备份含不支持的条目')
        if (e.isDirectory()) scan(path)
      }
    }
    scan(root)
    // Restoring a library does not grant permission to run its background jobs.
    for (const file of ['automations.json', 'proactive.json']) {
      const rel = 'Automations/' + file
      const target = join(root, rel)
      const backup = target + '.bak'
      const data = existsSync(target) ? read(rel) : existsSync(backup) ? read(rel + '.bak') : {}
      if (file === 'automations.json') {
        data.automations = (data.automations ?? []).map((job: object) => ({ ...job, enabled: false }))
      } else data.enabled = false
      mkdirSync(join(root, 'Automations'), { recursive: true })
      writeFileSync(target, JSON.stringify(data))
      rmSync(backup, { force: true })
    }
    const s = read('settings.json')
    const providers = (s.ai?.providers ?? []).map((p: any) => ({ id: p.id, kind: p.kind, label: p.label, model: p.model, reasoning: p.reasoning }))
    writeFileSync(join(root, 'settings.json'), JSON.stringify({ version: 2, general: s.general, appearance: s.appearance, data: s.data, onboarded: true, ai: { activeProvider: s.ai?.activeProvider, providers } }))
    for (const { token, hash } of manifest.files) {
      if (!tokens.delete(token)) throw Error('附件清单不匹配')
      const { id, name } = parseDraftFile(token)!
      const src = join(root, 'DraftPayload', id + '.bin')
      if (await digest(src) !== hash) throw Error('附件校验失败')
      const to = join(root, 'DraftAttachments', id)
      mkdirSync(to, { recursive: true })
      renameSync(src, join(to, name))
    }
    if (tokens.size) throw Error('备份缺少草稿附件')
    rmSync(join(root, 'DraftPayload'), { recursive: true, force: true })
    rmSync(join(root, 'StudyDesk.json'))
    writeFileSync(join(root, 'draft-restore.json'), JSON.stringify(manifest.entries))
    const id = Date.now() + '-' + randomBytes(6).toString('hex')
    if (destination) {
      mkdirSync(shelf(base), { recursive: true })
      const target = join(folder, 'StudyDesk-' + id)
      writeFileSync(join(root, '.studydesk-id'), id, { flag: 'wx' })
      renameSync(root, target)
      writeFileSync(join(shelf(base), id + '.location'), target, { flag: 'wx' })
    } else renameSync(root, join(folder, id))
    return id
  } finally { rmSync(stage, { recursive: true, force: true }) }
}
