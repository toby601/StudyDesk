import { hasUpdate } from '@shared/pluginListing'
import { extensionCatalog } from '@shared/extensionCatalog'
import { extensionCourses, fields, type Field } from './vault'
import { executePlugin, maxPackageBytes, parsePluginResult, validatePlugin } from './plugin-api.mjs'
import { join } from 'node:path'
import { readFileSync, writeFileSync, renameSync, lstatSync } from 'node:fs'
import { randomUUID } from 'node:crypto'

interface Option {
  key: string
  label: string
  choices: string[]
}
interface Extension {
  noteTransform?: boolean
  previous?: Extension
  version?: string
  description?: string
  options?: Option[]
  values?: Record<string, string>
  id: string
  command: string
  theme?: string
  compact?: boolean
  permissions?: Field[]
  grants?: Field[]
  events: string[]
  script: string
  enabled: boolean
  state: unknown
}
function list(profile: string): Extension[] {
  try { return JSON.parse(readFileSync(join(profile, 'extensions-v1.json'), 'utf8')) }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw error
  }
}
function save(profile: string, items: Extension[]) {
  const file = join(profile, 'extensions-v1.json')
  const temp = file + '.' + randomUUID()
  writeFileSync(temp, JSON.stringify(items), { flag: 'wx', mode: 0o600 })
  renameSync(temp, file)
}
export function extensionList(profile: string) {
  return list(profile).map(({ previous, noteTransform, id, command, events, enabled, version = '', theme = 'auto', compact = false,
    permissions = [], grants = [], description = '', options = [], values = {} }) =>
    ({ noteTransform, rollback: previous ? previous.version || "legacy" : "", id, command, events, enabled, version, theme, compact, permissions, grants, description, options, values }))
}
function readPackage(file: string) {
  const stat = lstatSync(file)
  if (!stat.isFile() || stat.size > maxPackageBytes) throw Error('Plugin limit exceeded')
  return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
}

type ConfirmChange = (before: Extension | undefined, after: Extension) => boolean
let revision = 0
export function manageExtension(profile: string, action: string, id: string, file?: string, permission?: string, key?: string, confirm?: ConfirmChange, downloaded?: string) {
  const items = list(profile)
  const index = items.findIndex(v => v.id === id)
  if (action === 'rollback' && items[index]?.previous) {
    const restored = items[index].previous!
    if (!confirm?.(items[index], restored)) return
    items[index] = { ...restored, state: {}, grants: [], enabled: false }
  } else if (action === 'catalog' || action === 'github' || (file && ['install', 'update'].includes(action))) {
    const source = action === 'catalog' ? extensionCatalog.find(entry => entry.id === id) : undefined
    const m = source ?? (downloaded ? JSON.parse(downloaded) : file ? readPackage(file) : undefined)
    validatePlugin(m, action === 'github' || action === 'update' || !!file?.toLowerCase().endsWith('.sdplugin'))
    const values = Object.fromEntries((m.options ?? []).map((option: Option) => [option.key, option.choices[0]]))
    const target = items.findIndex(item => item.id === m.id)
    const before = items[target]
    if (action === 'update' && (!before || id !== m.id)) throw Error('Plugin ID mismatch')
    const next: Extension = { ...m, values, state: {}, enabled: false, grants: [] }
    if (before) {
      if (!['update', 'github'].includes(action) || (before.version && !hasUpdate(m.version, before.version)))
        throw Error('Duplicate plugin or version is not newer')
      for (const option of next.options ?? []) {
        const value = before.values?.[option.key]
        if (value && option.choices.includes(value)) values[option.key] = value
      }
      if (!confirm?.(before, next)) return
      next.previous = { ...before, previous: undefined, state: {}, enabled: false, grants: [] }
      next.theme = before.theme
      next.compact = before.compact
      items[target] = next
    } else {
      if (items.length >= 16) throw Error('Plugin limit exceeded')
      if (action === 'github' && !confirm?.(undefined, next)) return
      items.push(next)
    }
  } else if (index >= 0 && action === 'option') {
    const option = items[index].options?.find(entry => entry.key === key)
    if (!option || !permission || !option.choices.includes(permission)) throw Error('Invalid plugin option')
    items[index].values = { ...items[index].values, [option.key]: permission }
  } else if (index >= 0 && action === 'theme' && permission && ['auto', 'pine', 'indigo'].includes(permission)) {
    items[index].theme = permission
  } else if (index >= 0 && action === 'compact' && ['true', 'false'].includes(permission ?? '')) {
    items[index].compact = permission === 'true'
  } else if (index >= 0 && (action === 'grant' || action === 'revoke')) {
    const item = items[index]
    if (!permission || !fields.includes(permission as Field) || !item.permissions?.includes(permission as Field)) throw Error('Unknown permission')
    const grants = new Set(item.grants)
    if (action === 'grant') grants.add(permission as Field)
    else {
      grants.delete(permission as Field)
      item.state = {}
    }
    item.grants = [...grants]
  } else if (index >= 0 && action === 'remove') items.splice(index, 1)
  else if (index >= 0 && ['enable','disable'].includes(action)) items[index].enabled = action === 'enable'
  else throw Error('Unknown extension')
  save(profile, items)
  revision++
}

let pending = 0
let queue = Promise.resolve()
export function runExtension(profile: string, id: string, event: string, page: string, root = profile) {
  if (pending >= 32) return Promise.reject(Error('Extension queue full'))
  pending++
  const version = revision
  const task = queue.then(async () => {
    const items = list(profile)
    const item = items.find(v => v.id === id)
    if (!['command', 'navigation'].includes(event) || version !== revision || !item?.enabled || (event !== 'command' && !item.events.includes(event)) ||
        typeof page !== 'string' || !/^[a-zA-Z0-9-]{1,52}$/.test(page)) throw Error('Extension permission denied')
    const allowed = fields.filter(field => item.permissions?.includes(field) && item.grants?.includes(field))
    const courses = event === 'command' && allowed.length ? await extensionCourses(root, allowed) : []
    if (version !== revision) throw Error('Extension changed')
    const raw = await executePlugin(item, event, item.events.includes('navigation') ? page : '', courses, {
      core: require.resolve('quickjs-emscripten-core'),
      variant: require.resolve('@jitl/quickjs-singlefile-cjs-release-sync')
    })
    if (version !== revision) throw Error('Extension changed')
    const result = parsePluginResult(raw)
    if (result.state !== undefined) {
      item.state = result.state
      save(profile, items)
    }
    return { text: result.text, rows: result.rows }
  })
  queue = task.then(() => {}, () => {}).finally(() => { pending-- })
  return task
}

// One explicit invocation, no library projection, previous state, persisted result or write capability.
export async function suggestNote(profile: string, id: string, text: string) {
  const item = list(profile).find(entry => entry.id === id)
  if (!item?.enabled || item.noteTransform !== true || typeof text !== 'string' || Buffer.byteLength(text) > 65536)
    throw Error('Extension permission denied')
  const start = revision
  const raw = await executePlugin({ ...item, state: {} }, 'note', '', [], {
    core: require.resolve('quickjs-emscripten-core'),
    variant: require.resolve('@jitl/quickjs-singlefile-cjs-release-sync')
  }, text)
  if (start !== revision || raw.length > 32768) throw Error('Extension changed or output too large')
  const result = JSON.parse(raw)
  if (typeof result?.note !== 'string' || !result.note.trim() || result.note.includes('\0') ||
      Buffer.byteLength(result.note) > 65536) throw Error('Invalid note proposal')
  return result.note as string
}
