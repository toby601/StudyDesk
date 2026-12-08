import { extensionCatalog } from '@shared/extensionCatalog'
import { extensionCourses, fields, type Field } from './vault'
import { Worker } from 'node:worker_threads'
import { join } from 'node:path'
import { readFileSync, writeFileSync, renameSync, lstatSync } from 'node:fs'
import { randomUUID } from 'node:crypto'

interface Option {
  key: string
  label: string
  choices: string[]
}
function validOptions(options: Option[]) {
  return Array.isArray(options) && options.length <= 12 && options.every(option =>
    typeof option?.key === 'string' && /^[a-z][a-z0-9_]{0,31}$/.test(option.key) &&
    typeof option.label === 'string' && option.label.trim() && option.label.length <= 60 &&
    Array.isArray(option.choices) && option.choices.length >= 2 && option.choices.length <= 12 &&
    option.choices.every(value => typeof value === 'string' && value.trim() && value.length <= 60) &&
    new Set(option.choices).size === option.choices.length
  ) && new Set(options.map(option => option.key)).size === options.length
}
interface Extension {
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
  return list(profile).map(({ previous, id, command, events, enabled, version = '', theme = 'auto', compact = false,
    permissions = [], grants = [], description = '', options = [], values = {} }) =>
    ({ rollback: previous ? previous.version || "legacy" : "", id, command, events, enabled, version, theme, compact, permissions, grants, description, options, values }))
}
function readPackage(file: string) {
  const stat = lstatSync(file)
  if (!stat.isFile() || stat.size > 65536) throw Error('Plugin limit exceeded')
  return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
}

type ConfirmChange = (before: Extension | undefined, after: Extension) => boolean
function newer(version: string, installed: string) {
  const old = installed.split('.').map(Number)
  const parts = version.split('.').map(Number)
  const first = parts.findIndex((value, i) => value !== old[i])
  return first >= 0 && parts[first] > old[first]
}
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
    if (m?.api !== 1) throw Error('插件接口版本不兼容 / Requires StudyDesk plugin API 1')
    if ((action === 'github' || action === 'update' || m.version !== undefined || file?.toLowerCase().endsWith('.sdplugin')) &&
        (typeof m.version !== 'string' || !/^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/.test(m.version)))
      throw Error('Invalid plugin version')
    if (typeof m.id !== 'string' || !/^[a-z][a-z0-9-]{0,47}$/.test(m.id) ||
        typeof m.command !== 'string' || !m.command.trim() || m.command.length > 80 ||
        typeof m.script !== 'string' || !m.script.trim() || !Array.isArray(m.events) || m.events.length > 1 || m.events.some((e: unknown) => e !== 'navigation') ||
        (m.permissions !== undefined && (!Array.isArray(m.permissions) ||
          m.permissions.some((key: Field) => !fields.includes(key)) || new Set(m.permissions).size !== m.permissions.length)) ||
        (m.description !== undefined && (typeof m.description !== 'string' || m.description.length > 500)) ||
        (m.options !== undefined && !validOptions(m.options)) ||
        Object.keys(m).some(key => !['api','id','command','events','script','permissions','description','options','version'].includes(key))) throw Error('Invalid extension')
    const values = Object.fromEntries((m.options ?? []).map((option: Option) => [option.key, option.choices[0]]))
    const target = items.findIndex(item => item.id === m.id)
    const before = items[target]
    if (action === 'update' && (!before || id !== m.id)) throw Error('Plugin ID mismatch')
    const next: Extension = { ...m, values, state: {}, enabled: false, grants: [] }
    if (before) {
      if (!['update', 'github'].includes(action) || (before.version && !newer(m.version, before.version)))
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

// Only this host bootstrap runs in Node. Guest code is evaluated inside QuickJS.
const bootstrap = `
const { parentPort, workerData } = require('node:worker_threads')
const { newQuickJSWASMModuleFromVariant } = require(workerData.core)
newQuickJSWASMModuleFromVariant(require(workerData.variant).default).then(mod => {
  const vm = mod.newContext()
  vm.runtime.setMemoryLimit(8 * 1024 * 1024)
  vm.runtime.setMaxStackSize(256 * 1024)
  const deadline = Date.now() + 120
  vm.runtime.setInterruptHandler(() => Date.now() > deadline)
  const result = vm.evalCode(workerData.program)
  if (result.error) throw Error('Plugin failed or timed out')
  if (vm.typeof(result.value) !== 'string') throw Error('Invalid plugin result')
  parentPort.postMessage(vm.getString(result.value))
})
`
function execute(item: Extension, event: string, page: string, courses: unknown[]): Promise<string> {
  const input = JSON.stringify({ event, page, courses, state: item.state, settings: { compact: item.compact ?? false, options: item.values ?? {} } })
  const program = 'JSON.stringify((function(sdk){"use strict";\n' + item.script + '\n})(JSON.parse(' + JSON.stringify(input) + ')))'
  return new Promise((resolve, reject) => {
    const worker = new Worker(bootstrap, { eval: true, workerData: {
      core: require.resolve('quickjs-emscripten-core'),
      variant: require.resolve('@jitl/quickjs-singlefile-cjs-release-sync'), program
    } })
    const timer = setTimeout(() => { void worker.terminate(); reject(Error('Plugin timeout')) }, 3000)
    worker.once('message', result => { clearTimeout(timer); void worker.terminate(); resolve(result) })
    worker.once('error', err => { clearTimeout(timer); reject(err) })
    worker.once('exit', () => { clearTimeout(timer); reject(Error('Plugin stopped')) })
  })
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
    const raw = await execute(item, event, item.events.includes('navigation') ? page : '', courses)
    if (version !== revision || raw.length > 32768) throw Error('Extension changed or output too large')
    const result = JSON.parse(raw)
    if (typeof result?.text !== 'string' || result.text.length > 4096) throw Error('Invalid extension output')
    const rows: { label: string; value: string; percent?: number }[] = result.rows ?? []
    if (!Array.isArray(rows) || rows.length > 40 || rows.some(row =>
      typeof row?.label !== 'string' || row.label.length > 120 ||
      typeof row.value !== 'string' || row.value.length > 200 ||
      (row.percent !== undefined && (!Number.isFinite(row.percent) || row.percent < 0 || row.percent > 100))
    )) throw Error('Invalid sidebar rows')
    if (result.state !== undefined) {
      item.state = result.state
      save(profile, items)
    }
    return { text: result.text as string, rows }
  })
  queue = task.then(() => {}, () => {}).finally(() => { pending-- })
  return task
}
