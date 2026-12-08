import { Worker } from 'node:worker_threads'
import { join } from 'node:path'
import { readFileSync, writeFileSync, renameSync, lstatSync } from 'node:fs'
import { randomUUID } from 'node:crypto'

interface Extension {
  id: string
  command: string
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
  return list(profile).map(({ id, command, events, enabled }) => ({ id, command, events, enabled }))
}
let revision = 0
export function manageExtension(profile: string, action: string, id: string, file?: string) {
  const items = list(profile)
  const index = items.findIndex(v => v.id === id)
  if (action === 'install' && file) {
    const stat = lstatSync(file)
    if (!stat.isFile() || stat.size > 65536 || items.length >= 16) throw Error('Plugin limit exceeded')
    const m = JSON.parse(readFileSync(file, 'utf8'))
    if (m?.api !== 1 || typeof m.id !== 'string' || !/^[a-z][a-z0-9-]{0,47}$/.test(m.id) ||
        typeof m.command !== 'string' || !m.command.trim() || m.command.length > 80 ||
        typeof m.script !== 'string' || !Array.isArray(m.events) || m.events.some((e: unknown) => e !== 'navigation') ||
        Object.keys(m).length !== 5 || items.some(v => v.id === m.id)) throw Error('Invalid or duplicate extension')
    items.push({ ...m, state: {}, enabled: false })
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
function execute(item: Extension, event: string, page: string): Promise<string> {
  const input = JSON.stringify({ event, page, state: item.state })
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
let queue = Promise.resolve()
export function runExtension(profile: string, id: string, event: string, page: string) {
  const version = revision
  const task = queue.then(async () => {
    const items = list(profile)
    const item = items.find(v => v.id === id)
    if (version !== revision || !item?.enabled || (event !== 'command' && !item.events.includes(event)) ||
        typeof page !== 'string' || !/^[a-zA-Z0-9-]{1,52}$/.test(page)) throw Error('Extension permission denied')
    const raw = await execute(item, event, item.events.includes('navigation') ? page : '')
    if (version !== revision || raw.length > 32768) throw Error('Extension changed or output too large')
    const result = JSON.parse(raw)
    if (typeof result?.text !== 'string' || result.text.length > 4096) throw Error('Invalid extension output')
    if (result.state !== undefined) {
      item.state = result.state
      save(profile, items)
    }
    return result.text as string
  })
  queue = task.then(() => {}, () => {})
  return task
}
