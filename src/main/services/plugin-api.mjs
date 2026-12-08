// Shared by the Electron main process and the offline developer CLI.
import { Worker } from 'node:worker_threads'

export const fields = Object.freeze(['topics', 'objectives', 'glossary', 'notes', 'attempts', 'reviews'])
export const maxPackageBytes = 65536
const allowed = new Set(['api', 'id', 'command', 'events', 'script', 'permissions', 'description', 'options', 'version', 'noteTransform'])

function validOptions(options) {
  return Array.isArray(options) && options.length <= 12 && options.every(option =>
    typeof option?.key === 'string' && /^[a-z][a-z0-9_]{0,31}$/.test(option.key) &&
    typeof option.label === 'string' && option.label.trim() && option.label.length <= 60 &&
    Array.isArray(option.choices) && option.choices.length >= 2 && option.choices.length <= 12 &&
    option.choices.every(value => typeof value === 'string' && value.trim() && value.length <= 60) &&
    new Set(option.choices).size === option.choices.length
  ) && new Set(options.map(option => option.key)).size === options.length
}

export function validatePlugin(m, requireVersion = true) {
  if (m?.api !== 1) throw Error('插件接口版本不兼容 / Requires StudyDesk plugin API 1')
  if ((requireVersion || m.version !== undefined) &&
      (typeof m.version !== 'string' || !/^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/.test(m.version)))
    throw Error('Invalid plugin version (expected x.y.z)')
  if (typeof m.id !== 'string' || !/^[a-z][a-z0-9-]{0,47}$/.test(m.id)) throw Error('Invalid plugin id')
  if (typeof m.command !== 'string' || !m.command.trim() || m.command.length > 80) throw Error('Invalid command (1–80 characters)')
  if (typeof m.script !== 'string' || !m.script.trim()) throw Error('Empty plugin script')
  if (!Array.isArray(m.events) || m.events.length > 1 || m.events.some(e => e !== 'navigation'))
    throw Error('Invalid events (expected [] or ["navigation"])')
  if (m.permissions !== undefined && (!Array.isArray(m.permissions) ||
      m.permissions.some(key => !fields.includes(key)) || new Set(m.permissions).size !== m.permissions.length))
    throw Error('Invalid or duplicate permissions: ' + fields.join(', '))
  if (m.description !== undefined && (typeof m.description !== 'string' || m.description.length > 500))
    throw Error('Invalid description (maximum 500 characters)')
  if (m.options !== undefined && !validOptions(m.options)) throw Error('Invalid options: check keys, labels and unique choices')
  if (m.noteTransform !== undefined && typeof m.noteTransform !== 'boolean') throw Error('Invalid noteTransform')
  const extra = Object.keys(m).find(key => !allowed.has(key))
  if (extra !== undefined) throw Error('Unknown plugin field: ' + JSON.stringify(extra))
}

export function parsePluginResult(raw) {
  if (raw.length > 32768) throw Error('Plugin output too large')
  const result = JSON.parse(raw)
  if (typeof result?.text !== 'string' || result.text.length > 4096) throw Error('Invalid extension output')
  const rows = result.rows ?? []
  if (!Array.isArray(rows) || rows.length > 40 || rows.some(row =>
    typeof row?.label !== 'string' || row.label.length > 120 ||
    typeof row.value !== 'string' || row.value.length > 200 ||
    (row.percent !== undefined && (!Number.isFinite(row.percent) || row.percent < 0 || row.percent > 100))
  )) throw Error('Invalid sidebar rows')
  return { text: result.text, rows, state: result.state }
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
export function executePlugin(item, event, page, courses, modules, note) {
  const input = JSON.stringify({ event, page, courses, note, state: item.state, settings: { compact: item.compact ?? false, options: item.values ?? {} } })
  const program = 'JSON.stringify((function(sdk){"use strict";\n' + item.script + '\n})(JSON.parse(' + JSON.stringify(input) + ')))'
  return new Promise((resolve, reject) => {
    const worker = new Worker(bootstrap, { eval: true, workerData: {
      core: modules.core, variant: modules.variant, program
    } })
    const timer = setTimeout(() => { void worker.terminate(); reject(Error('Plugin timeout')) }, 3000)
    worker.once('message', result => { clearTimeout(timer); void worker.terminate(); resolve(result) })
    worker.once('error', err => { clearTimeout(timer); reject(err) })
    worker.once('exit', () => { clearTimeout(timer); reject(Error('Plugin stopped')) })
  })
}
